// Print-ready souvenir magnets, each with its own QR code.
//
//   node scripts/generate-magnets.mjs generate --batch 2026-11-sample --count 10
//   node --env-file=.env.local scripts/generate-magnets.mjs register --batch 2026-11-sample
//
// `generate` writes one PNG per magnet, codes.csv and a multi-page PDF into
// print/magnets/<batch>/ (gitignored: these files ARE the access codes).
// `register` inserts that batch's codes into the `magnets` table. A magnet whose
// code was never registered opens a "not found" page, so register before the
// batch goes on sale.
//
// Print spec (from the supplier brief): 9 x 6 cm trimmed, 3 mm bleed per side,
// 300 dpi => a 9.6 x 6.6 cm file of 1134 x 780 px. Nothing that matters sits
// within 4 mm of the cut line.

import { execFileSync } from "node:child_process";
import { randomInt } from "node:crypto";
import { existsSync, mkdirSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import path from "node:path";
import { fileURLToPath, pathToFileURL } from "node:url";

import opentype from "opentype.js";
import QRCode from "qrcode";
import sharp from "sharp";

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");

const WIDTH = 1134;
const HEIGHT = 780;
const DPI = 300;
const PX_PER_MM = DPI / 25.4;
// 3 mm bleed + 4 mm safe zone, rounded up.
const SAFE = Math.ceil(7 * PX_PER_MM);

const NAVY = "#102A35";
const SAND = "#F7F4EE";

// Same alphabet as lib/magnets.ts (MAGNET_CODE_PATTERN). No 0/O or 1/I/L.
const ALPHABET = "ABCDEFGHJKMNPQRSTUVWXYZ23456789";
const CODE_LENGTH = 6;

// Uppercase end to end: the QR alphanumeric set has no lowercase, and staying
// inside it keeps the symbol at 29x29 modules even at error-correction level Q.
// next.config.ts redirects /M/<code> to the real /m/<code> route.
const QR_BASE = "HTTPS://WWW.MAZATLANPULSE.COM.MX/M/";
const TYPE_IN_URL = "mazatlanpulse.com.mx/m";

const DESIGNS = [
  { id: "faro", file: "public/images/magnet/magnet-1.jpg", position: "centre" },
  { id: "sunset", file: "public/images/magnet/magnet-2.jpg", position: "centre" },
  // Shifted so the towers and the door clear the QR card.
  { id: "cathedral", file: "public/images/magnet/magnet-3.webp", position: "east" },
];

// Type is drawn as vector outlines read straight from the TTFs. sharp's own
// text renderer goes through the system font stack, which ignores `fontfile`
// on macOS and silently substitutes a default sans: outlines render the same
// on every machine.
const loadFont = (file) => {
  const buffer = readFileSync(path.join(ROOT, "assets", file));
  return opentype.parse(buffer.buffer.slice(buffer.byteOffset, buffer.byteOffset + buffer.byteLength));
};
const FONTS = {
  display: loadFont("Fraunces-Bold.ttf"),
  sansBold: loadFont("Karla-Bold.ttf"),
};

function newCode() {
  let code = "";
  for (let i = 0; i < CODE_LENGTH; i++) code += ALPHABET[randomInt(ALPHABET.length)];
  return code;
}

/** One line of text as a tight SVG. `size` and `spacing` are in pixels. */
function text(content, { font, size, color, spacing = 0 }) {
  const outline = font.getPath(content, 0, 0, size, { letterSpacing: spacing / size });
  const box = outline.getBoundingBox();
  const pad = 2;
  const width = Math.ceil(box.x2 - box.x1) + pad * 2;
  const height = Math.ceil(box.y2 - box.y1) + pad * 2;
  const input = Buffer.from(
    `<svg xmlns="http://www.w3.org/2000/svg" width="${width}" height="${height}">` +
      `<path transform="translate(${pad - box.x1} ${pad - box.y1})" fill="${color}" d="${outline.toPathData(2)}"/></svg>`,
  );
  return { input, width, height };
}

function qrCardSvg(matrix, moduleSize, card) {
  const { size, data } = matrix;
  let modules = "";
  for (let row = 0; row < size; row++) {
    for (let col = 0; col < size; col++) {
      if (data[row * size + col]) {
        modules += `<rect x="${card.qrX + col * moduleSize}" y="${card.qrY + row * moduleSize}" width="${moduleSize}" height="${moduleSize}"/>`;
      }
    }
  }
  // crispEdges: anti-aliased module edges are what make a printed QR hard to read.
  return Buffer.from(
    `<svg xmlns="http://www.w3.org/2000/svg" width="${card.w}" height="${card.h}" shape-rendering="crispEdges">` +
      `<rect width="${card.w}" height="${card.h}" rx="26" fill="#fff" shape-rendering="geometricPrecision"/>` +
      `<g fill="${NAVY}">${modules}</g></svg>`,
  );
}

async function renderMagnet(design, code) {
  const qr = QRCode.create(QR_BASE + code, { errorCorrectionLevel: "Q" });
  const moduleSize = 8;
  const qrSize = qr.modules.size * moduleSize;
  // 4 modules of white on every side: the quiet zone scanners need.
  const quiet = moduleSize * 4;

  const label = text("Scan your memory", { font: FONTS.sansBold, size: 25, color: NAVY });
  const url = text(TYPE_IN_URL, { font: FONTS.sansBold, size: 20, color: "#5E6D74" });
  const codeLine = text(code, { font: FONTS.sansBold, size: 25, color: NAVY, spacing: 5 });

  const card = { w: qrSize + quiet * 2, qrX: quiet, qrY: quiet };
  const labelY = card.qrY + qrSize + 14;
  const urlY = labelY + label.height + 12;
  const codeY = urlY + url.height + 6;
  card.h = codeY + codeLine.height + 22;
  const cardX = WIDTH - SAFE - card.w;
  const cardY = HEIGHT - SAFE - card.h;
  const centre = (item) => cardX + Math.round((card.w - item.width) / 2);

  const title = text("Mazatlán", { font: FONTS.display, size: 132, color: "#FFFFFF" });
  const titleShadow = await sharp(text("Mazatlán", { font: FONTS.display, size: 132, color: "#000000" }).input)
    .extend({ top: 24, bottom: 24, left: 24, right: 24, background: { r: 0, g: 0, b: 0, alpha: 0 } })
    .blur(9)
    .ensureAlpha(0.55)
    .png()
    .toBuffer();
  const subtitle = text("SINALOA · MÉXICO", { font: FONTS.sansBold, size: 30, color: SAND, spacing: 4 });

  const subtitleY = HEIGHT - SAFE - subtitle.height;
  const titleY = subtitleY - title.height - 10;

  // Darkens only the bottom, where the type sits; the sky stays as shot.
  const scrim = Buffer.from(
    `<svg xmlns="http://www.w3.org/2000/svg" width="${WIDTH}" height="${HEIGHT}">` +
      `<defs><linearGradient id="g" x1="0" y1="0" x2="0" y2="1">` +
      `<stop offset="0.5" stop-color="${NAVY}" stop-opacity="0"/>` +
      `<stop offset="1" stop-color="${NAVY}" stop-opacity="0.82"/></linearGradient></defs>` +
      `<rect width="${WIDTH}" height="${HEIGHT}" fill="url(#g)"/></svg>`,
  );

  return sharp(path.join(ROOT, design.file))
    .resize(WIDTH, HEIGHT, { fit: "cover", position: design.position })
    .composite([
      { input: scrim, left: 0, top: 0 },
      { input: titleShadow, left: SAFE - 24, top: titleY - 24 + 5 },
      { input: title.input, left: SAFE, top: titleY },
      { input: subtitle.input, left: SAFE + 4, top: subtitleY },
      { input: qrCardSvg(qr.modules, moduleSize, card), left: cardX, top: cardY },
      { input: label.input, left: centre(label), top: cardY + labelY },
      { input: url.input, left: centre(url), top: cardY + urlY },
      { input: codeLine.input, left: centre(codeLine), top: cardY + codeY },
    ])
    .withMetadata({ density: DPI })
    .png({ compressionLevel: 9 })
    .toBuffer();
}

/** One magnet per page at exact trim+bleed size, for suppliers who want a PDF. */
function writePdf(dir, files) {
  const chrome = "/Applications/Google Chrome.app/Contents/MacOS/Google Chrome";
  if (!existsSync(chrome)) {
    console.warn("Chrome not found: skipped magnets.pdf (the PNGs and codes.csv are complete).");
    return;
  }
  const html = path.join(dir, "magnets.html");
  writeFileSync(
    html,
    `<!doctype html><meta charset="utf-8"><style>@page{size:96mm 66mm;margin:0}html,body{margin:0}` +
      `img{display:block;width:96mm;height:66mm;page-break-after:always}</style>` +
      files.map((file) => `<img src="${file}">`).join(""),
  );
  execFileSync(
    chrome,
    ["--headless=new", "--disable-gpu", "--no-pdf-header-footer", `--print-to-pdf=${path.join(dir, "magnets.pdf")}`, pathToFileURL(html).href],
    { stdio: "ignore" },
  );
  rmSync(html);
}

function parseArgs(argv) {
  const [command, ...rest] = argv;
  const options = { command, batch: null, count: 10 };
  for (let i = 0; i < rest.length; i += 2) {
    if (rest[i] === "--batch") options.batch = rest[i + 1];
    else if (rest[i] === "--count") options.count = Number(rest[i + 1]);
    else throw new Error(`Unknown option: ${rest[i]}`);
  }
  if (!["generate", "register"].includes(command)) throw new Error("Usage: generate|register --batch <name> [--count <per design>]");
  if (!options.batch || !/^[a-z0-9-]+$/.test(options.batch)) throw new Error("--batch is required (lowercase letters, digits, dashes)");
  if (!Number.isInteger(options.count) || options.count < 1 || options.count > 1000) throw new Error("--count must be 1-1000");
  return options;
}

async function generate({ batch, count }) {
  const dir = path.join(ROOT, "print/magnets", batch);
  if (existsSync(path.join(dir, "codes.csv"))) {
    // Regenerating would mint new codes and orphan anything already printed.
    throw new Error(`${path.relative(ROOT, dir)} already exists. Use a new --batch name.`);
  }
  mkdirSync(dir, { recursive: true });

  const used = new Set();
  const rows = [];
  const files = [];
  for (const design of DESIGNS) {
    for (let n = 1; n <= count; n++) {
      let code;
      do code = newCode();
      while (used.has(code));
      used.add(code);

      const file = `${design.id}-${String(n).padStart(3, "0")}-${code}.png`;
      writeFileSync(path.join(dir, file), await renderMagnet(design, code));
      files.push(file);
      rows.push([code, design.id, batch, `https://www.mazatlanpulse.com.mx/m/${code}`, file]);
    }
    console.log(`${design.id}: ${count} magnets`);
  }

  writeFileSync(path.join(dir, "codes.csv"), ["code,design,batch,url,file", ...rows.map((row) => row.join(","))].join("\n") + "\n");
  writePdf(dir, files);
  console.log(`\n${rows.length} magnets in ${path.relative(ROOT, dir)}/`);
  console.log(`Next: node --env-file=.env.local scripts/generate-magnets.mjs register --batch ${batch}`);
}

async function register({ batch }) {
  const csv = path.join(ROOT, "print/magnets", batch, "codes.csv");
  if (!existsSync(csv)) throw new Error(`No codes.csv for batch "${batch}". Run generate first.`);
  const rows = readFileSync(csv, "utf8").trim().split("\n").slice(1).map((line) => {
    const [code, design] = line.split(",");
    return { code, design, batch };
  });

  const { createClient } = await import("@supabase/supabase-js");
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const key = process.env.SUPABASE_SERVICE_ROLE_KEY;
  if (!url || !key) throw new Error("Missing Supabase env. Run with: node --env-file=.env.local ...");
  const supabase = createClient(url, key, { auth: { persistSession: false } });

  // ignoreDuplicates: re-running register for the same batch is a no-op, and it
  // never resets the counters of a magnet that's already been scanned.
  const { error } = await supabase.from("magnets").upsert(rows, { onConflict: "code", ignoreDuplicates: true });
  if (error) throw new Error(`Register failed: ${error.message}`);

  const { count } = await supabase.from("magnets").select("code", { count: "exact", head: true }).eq("batch", batch);
  console.log(`Batch "${batch}": ${count} of ${rows.length} codes registered.`);
  if (count !== rows.length) {
    throw new Error("Some codes belong to another batch already. Do not print this batch; generate a new one.");
  }
}

const options = parseArgs(process.argv.slice(2));
await (options.command === "generate" ? generate(options) : register(options));
