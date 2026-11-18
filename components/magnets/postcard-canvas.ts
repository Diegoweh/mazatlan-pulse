/**
 * Draws the postcard. Everything here runs in the visitor's browser: the
 * full-size photos never leave the device, only the finished JPEG they choose
 * to save.
 */

export const POSTCARD_WIDTH = 1080;
// 4:5 — the tallest shape Instagram shows uncropped, and close to a real postcard.
export const POSTCARD_HEIGHT = 1350;

const COLORS = {
  sand: "#f7f4ee",
  navy: "#102a35",
  ink: "#172126",
  tealInk: "#266b69",
  coral: "#e87561",
  muted: "#5e6d74",
};

const MARGIN = 48;
const GAP = 16;
const RADIUS = 22;
const PHOTO_BOTTOM = 1000;

export interface PostcardFonts {
  display: string;
  sans: string;
}

export interface PostcardContent {
  photos: CanvasImageSource[];
  title: string;
  caption: string;
  /** e.g. "MAZATLÁN, SINALOA · NOV 2026" */
  stamp: string;
}

type Rect = { x: number; y: number; w: number; h: number };

function photoRects(count: number): Rect[] {
  const x = MARGIN;
  const y = MARGIN;
  const w = POSTCARD_WIDTH - MARGIN * 2;
  const h = PHOTO_BOTTOM - MARGIN;

  if (count <= 1) return [{ x, y, w, h }];
  if (count === 2) {
    const half = (h - GAP) / 2;
    return [
      { x, y, w, h: half },
      { x, y: y + half + GAP, w, h: half },
    ];
  }
  // One hero on top, two beneath it.
  const top = Math.round(h * 0.6);
  const bottom = h - top - GAP;
  const halfW = (w - GAP) / 2;
  return [
    { x, y, w, h: top },
    { x, y: y + top + GAP, w: halfW, h: bottom },
    { x: x + halfW + GAP, y: y + top + GAP, w: halfW, h: bottom },
  ];
}

function sourceSize(source: CanvasImageSource): { width: number; height: number } {
  const s = source as { width: number; height: number };
  return { width: s.width, height: s.height };
}

/** object-fit: cover, clipped to a rounded rect. */
function drawCover(ctx: CanvasRenderingContext2D, source: CanvasImageSource, rect: Rect) {
  const { width, height } = sourceSize(source);
  const scale = Math.max(rect.w / width, rect.h / height);
  const sw = rect.w / scale;
  const sh = rect.h / scale;

  ctx.save();
  ctx.beginPath();
  ctx.roundRect(rect.x, rect.y, rect.w, rect.h, RADIUS);
  ctx.clip();
  ctx.drawImage(source, (width - sw) / 2, (height - sh) / 2, sw, sh, rect.x, rect.y, rect.w, rect.h);
  ctx.restore();
}

function wrapLines(ctx: CanvasRenderingContext2D, text: string, maxWidth: number, maxLines: number) {
  const lines: string[] = [];
  let line = "";
  for (const word of text.split(/\s+/).filter(Boolean)) {
    const candidate = line ? `${line} ${word}` : word;
    if (ctx.measureText(candidate).width <= maxWidth || !line) {
      line = candidate;
    } else {
      lines.push(line);
      line = word;
    }
  }
  if (line) lines.push(line);

  if (lines.length <= maxLines) return lines;
  // Out of room: end the last visible line with an ellipsis rather than drop text silently.
  const kept = lines.slice(0, maxLines);
  let last = kept[maxLines - 1];
  while (last && ctx.measureText(`${last}…`).width > maxWidth) last = last.slice(0, -1);
  kept[maxLines - 1] = `${last.trimEnd()}…`;
  return kept;
}

export function drawPostcard(
  canvas: HTMLCanvasElement,
  content: PostcardContent,
  fonts: PostcardFonts,
) {
  canvas.width = POSTCARD_WIDTH;
  canvas.height = POSTCARD_HEIGHT;
  const ctx = canvas.getContext("2d");
  if (!ctx) return;

  ctx.fillStyle = COLORS.sand;
  ctx.fillRect(0, 0, POSTCARD_WIDTH, POSTCARD_HEIGHT);

  const rects = photoRects(content.photos.length);
  if (content.photos.length === 0) {
    ctx.fillStyle = "#e8f1f0";
    ctx.beginPath();
    ctx.roundRect(rects[0].x, rects[0].y, rects[0].w, rects[0].h, RADIUS);
    ctx.fill();
    ctx.fillStyle = COLORS.tealInk;
    ctx.font = `600 40px ${fonts.sans}`;
    ctx.textAlign = "center";
    ctx.fillText("Your photos go here", POSTCARD_WIDTH / 2, (MARGIN + PHOTO_BOTTOM) / 2);
    ctx.textAlign = "left";
  }
  content.photos.forEach((photo, index) => drawCover(ctx, photo, rects[index]));

  const textWidth = POSTCARD_WIDTH - MARGIN * 2;
  ctx.textBaseline = "alphabetic";

  // Title: shrink to fit one line rather than wrap.
  let titleSize = 68;
  do {
    ctx.font = `700 ${titleSize}px ${fonts.display}`;
    titleSize -= 2;
  } while (ctx.measureText(content.title).width > textWidth && titleSize > 36);
  ctx.fillStyle = COLORS.navy;
  ctx.fillText(content.title, MARGIN, PHOTO_BOTTOM + 86, textWidth);

  ctx.font = `500 34px ${fonts.sans}`;
  ctx.fillStyle = COLORS.ink;
  wrapLines(ctx, content.caption, textWidth, 3).forEach((line, index) => {
    // Three lines end at 1224, clear of the coral rule at 1258.
    ctx.fillText(line, MARGIN, PHOTO_BOTTOM + 136 + index * 44);
  });

  // Footer: coral rule, place + date on the left, site on the right.
  const footerY = POSTCARD_HEIGHT - MARGIN;
  ctx.fillStyle = COLORS.coral;
  ctx.fillRect(MARGIN, footerY - 44, 72, 5);

  ctx.font = `700 22px ${fonts.sans}`;
  ctx.fillStyle = COLORS.tealInk;
  // Not in every browser yet; the stamp just renders untracked without it.
  if ("letterSpacing" in ctx) ctx.letterSpacing = "3px";
  ctx.fillText(content.stamp, MARGIN, footerY);
  if ("letterSpacing" in ctx) ctx.letterSpacing = "0px";

  ctx.font = `500 22px ${fonts.sans}`;
  ctx.fillStyle = COLORS.muted;
  ctx.textAlign = "right";
  ctx.fillText("mazatlanpulse.com.mx", POSTCARD_WIDTH - MARGIN, footerY);
  ctx.textAlign = "left";
}

/**
 * Decodes a picked file into two canvases: one big enough to print on the
 * postcard, and a 512px thumbnail (base64 JPEG, no data: prefix) for the
 * caption request. Small on purpose — image tokens scale with pixel area.
 */
export async function preparePhoto(file: File): Promise<{ source: HTMLCanvasElement; thumb: string }> {
  // from-image applies EXIF rotation, so portrait phone shots aren't sideways.
  const bitmap = await createImageBitmap(file, { imageOrientation: "from-image" });
  try {
    const scaled = (maxEdge: number, quality?: number) => {
      const scale = Math.min(1, maxEdge / Math.max(bitmap.width, bitmap.height));
      const canvas = document.createElement("canvas");
      canvas.width = Math.max(1, Math.round(bitmap.width * scale));
      canvas.height = Math.max(1, Math.round(bitmap.height * scale));
      const ctx = canvas.getContext("2d");
      if (!ctx) throw new Error("Canvas unavailable");
      ctx.imageSmoothingQuality = "high";
      ctx.drawImage(bitmap, 0, 0, canvas.width, canvas.height);
      return quality === undefined ? canvas : canvas.toDataURL("image/jpeg", quality);
    };

    const source = scaled(1600) as HTMLCanvasElement;
    const thumb = (scaled(512, 0.7) as string).replace(/^data:image\/jpeg;base64,/, "");
    return { source, thumb };
  } finally {
    bitmap.close();
  }
}
