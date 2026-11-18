"use client";

import { useEffect, useRef, useState } from "react";

import { suggestCaption } from "@/app/m/[code]/actions";
import { MAX_PHOTOS } from "@/lib/magnets";

import { drawPostcard, preparePhoto, type PostcardFonts } from "./postcard-canvas";

interface Photo {
  id: string;
  source: HTMLCanvasElement;
  thumb: string;
}

const DEFAULT_TITLE = "Greetings from Mazatlán";
const TITLE_MAX = 40;
const CAPTION_MAX = 140;

const CAPTION_ERRORS = {
  limit: "This magnet has used up its caption suggestions. You can still write your own below.",
  invalid: "Those photos couldn't be read for a caption. You can write your own below.",
  unavailable: "Couldn't write a caption just now. Try again, or write your own below.",
} as const;

/** The site's own fonts, as next/font registered them, for use on the canvas. */
function readFonts(): PostcardFonts {
  const style = getComputedStyle(document.body);
  const display = style.getPropertyValue("--font-fraunces").trim();
  const sans = style.getPropertyValue("--font-karla").trim();
  return {
    display: `${display ? `${display}, ` : ""}Georgia, serif`,
    sans: `${sans ? `${sans}, ` : ""}system-ui, sans-serif`,
  };
}

function stamp(): string {
  const now = new Date();
  const month = now.toLocaleString("en-US", { month: "short" }).toUpperCase();
  return `MAZATLÁN, SINALOA · ${month} ${now.getFullYear()}`;
}

/**
 * Upload 1-3 photos, get a caption, save a postcard.
 *
 * The postcard is composed on a canvas here in the browser. The only thing sent
 * to the server is a set of 512px thumbnails, and only when the visitor asks
 * for a caption.
 */
export function PostcardMaker({ code }: { code: string }) {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const [photos, setPhotos] = useState<Photo[]>([]);
  const [title, setTitle] = useState(DEFAULT_TITLE);
  const [caption, setCaption] = useState("");
  const [busy, setBusy] = useState<"photos" | "caption" | "save" | null>(null);
  const [message, setMessage] = useState<string | null>(null);
  const [saved, setSaved] = useState(false);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    let cancelled = false;

    const fonts = readFonts();
    const content = { photos: photos.map((photo) => photo.source), title, caption, stamp: stamp() };
    drawPostcard(canvas, content, fonts);

    // Canvas text doesn't trigger a font download the way DOM text does. If the
    // display font isn't in yet, the first draw used the fallback: redraw once.
    void Promise.all([
      document.fonts.load(`700 60px ${fonts.display}`),
      document.fonts.load(`500 34px ${fonts.sans}`),
    ]).then(() => {
      if (!cancelled) drawPostcard(canvas, content, fonts);
    });

    return () => {
      cancelled = true;
    };
  }, [photos, title, caption]);

  async function addPhotos(files: FileList | null) {
    if (!files?.length) return;
    setMessage(null);
    setBusy("photos");

    const room = MAX_PHOTOS - photos.length;
    const picked = Array.from(files).slice(0, room);
    const prepared: Photo[] = [];
    let failed = 0;
    for (const file of picked) {
      try {
        prepared.push({ id: crypto.randomUUID(), ...(await preparePhoto(file)) });
      } catch {
        failed += 1;
      }
    }

    setPhotos((current) => [...current, ...prepared].slice(0, MAX_PHOTOS));
    if (failed > 0) {
      setMessage("One of those files couldn't be opened as a photo. Try a JPEG or PNG.");
    } else if (files.length > room) {
      setMessage(`A postcard holds up to ${MAX_PHOTOS} photos, so only the first ${room} were added.`);
    }
    setBusy(null);
  }

  async function writeCaption() {
    setMessage(null);
    setBusy("caption");
    try {
      const result = await suggestCaption(code, photos.map((photo) => photo.thumb));
      if (result.ok) {
        setTitle(result.title);
        setCaption(result.caption);
      } else {
        setMessage(CAPTION_ERRORS[result.reason]);
      }
    } catch {
      setMessage(CAPTION_ERRORS.unavailable);
    }
    setBusy(null);
  }

  async function save() {
    const canvas = canvasRef.current;
    if (!canvas) return;
    setMessage(null);
    setBusy("save");

    const blob = await new Promise<Blob | null>((resolve) =>
      canvas.toBlob(resolve, "image/jpeg", 0.92),
    );
    if (!blob) {
      setMessage("Couldn't create the image. Try again.");
      setBusy(null);
      return;
    }

    const file = new File([blob], "mazatlan-postcard.jpg", { type: "image/jpeg" });
    let done = false;

    // On phones the share sheet is the way into the photo library; a plain
    // download lands in Files, where most people never look.
    if (navigator.canShare?.({ files: [file] })) {
      try {
        await navigator.share({ files: [file], title: "My Mazatlán postcard" });
        done = true;
      } catch (error) {
        // AbortError = they closed the sheet. Anything else: fall through to download.
        if (error instanceof DOMException && error.name === "AbortError") {
          setBusy(null);
          return;
        }
      }
    }

    if (!done) {
      const url = URL.createObjectURL(blob);
      const link = document.createElement("a");
      link.href = url;
      link.download = file.name;
      link.click();
      setTimeout(() => URL.revokeObjectURL(url), 10_000);
    }

    setSaved(true);
    setBusy(null);
  }

  const hasPhotos = photos.length > 0;

  return (
    <div className="grid gap-8 md:grid-cols-2 md:items-start">
      <div className="space-y-5">
        <div className="space-y-3">
          <p className="text-sm font-semibold text-navy">
            1. Add your photos{" "}
            <span className="font-normal text-muted">
              ({photos.length}/{MAX_PHOTOS})
            </span>
          </p>

          {hasPhotos ? (
            <ul className="flex flex-wrap gap-3">
              {photos.map((photo, index) => (
                <li key={photo.id} className="relative">
                  {/* A data: thumbnail made in the browser; next/image has nothing to optimize. */}
                  {/* eslint-disable-next-line @next/next/no-img-element */}
                  <img
                    src={`data:image/jpeg;base64,${photo.thumb}`}
                    alt={`Your photo ${index + 1}`}
                    className="h-20 w-20 rounded-lg object-cover"
                  />
                  <button
                    type="button"
                    onClick={() => setPhotos((current) => current.filter((item) => item.id !== photo.id))}
                    aria-label={`Remove photo ${index + 1}`}
                    className="absolute -top-2 -right-2 flex h-7 w-7 items-center justify-center rounded-full border border-line bg-surface text-sm font-bold text-navy shadow-sm"
                  >
                    <span aria-hidden>×</span>
                  </button>
                </li>
              ))}
            </ul>
          ) : null}

          {photos.length < MAX_PHOTOS ? (
            <label className="btn-secondary inline-flex cursor-pointer px-5 py-2.5 text-sm">
              {busy === "photos" ? "Opening…" : hasPhotos ? "Add another photo" : "Choose photos"}
              <input
                type="file"
                accept="image/*"
                multiple
                className="sr-only"
                disabled={busy !== null}
                onChange={(event) => {
                  void addPhotos(event.target.files);
                  // Same file twice in a row should still fire a change.
                  event.target.value = "";
                }}
              />
            </label>
          ) : null}

          <p className="text-xs leading-relaxed text-muted">
            Your postcard is put together on your phone. If you ask for a caption, small previews
            of your photos are sent to an AI service to write it. We don&apos;t keep them.
          </p>
        </div>

        <div className="space-y-3">
          <p className="text-sm font-semibold text-navy">2. Add the words</p>
          <button
            type="button"
            onClick={() => void writeCaption()}
            disabled={!hasPhotos || busy !== null}
            className="btn-primary px-5 py-2.5 text-sm disabled:cursor-not-allowed disabled:opacity-50"
          >
            {busy === "caption" ? "Looking at your photos…" : "Write a caption for me"}
          </button>

          <label className="block space-y-1">
            <span className="text-xs font-semibold text-muted">Title</span>
            <input
              value={title}
              maxLength={TITLE_MAX}
              onChange={(event) => setTitle(event.target.value)}
              className="w-full rounded-lg border border-line bg-surface px-3 py-2 text-ink"
            />
          </label>
          <label className="block space-y-1">
            <span className="text-xs font-semibold text-muted">Caption</span>
            <textarea
              value={caption}
              maxLength={CAPTION_MAX}
              rows={3}
              placeholder="Write your own, or let us suggest one."
              onChange={(event) => setCaption(event.target.value)}
              className="w-full rounded-lg border border-line bg-surface px-3 py-2 text-ink"
            />
          </label>
        </div>

        {/* Announced, since errors here arrive without a page change. */}
        <p role="status" className="min-h-5 text-sm text-coral-ink">
          {message}
        </p>

        <div className="space-y-3">
          <p className="text-sm font-semibold text-navy">3. Keep it</p>
          <button
            type="button"
            onClick={() => void save()}
            disabled={!hasPhotos || busy !== null}
            className="btn-primary px-6 py-3 text-base disabled:cursor-not-allowed disabled:opacity-50"
          >
            {busy === "save" ? "Saving…" : "Save my postcard"}
          </button>
          {saved ? (
            <p className="rounded-lg bg-teal-wash px-4 py-3 text-sm text-teal-ink">
              Saved. Still in town?{" "}
              <a href="#next" className="font-semibold underline">
                Here&apos;s what to do next ↓
              </a>
            </p>
          ) : null}
        </div>
      </div>

      <div className="md:sticky md:top-24">
        <canvas
          ref={canvasRef}
          role="img"
          aria-label={`Postcard preview: ${title}. ${caption}`}
          className="mx-auto h-auto w-full max-w-sm rounded-lg border border-line shadow-[var(--shadow-card)]"
        />
      </div>
    </div>
  );
}
