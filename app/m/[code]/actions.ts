"use server";

import { MAX_PHOTOS } from "@/lib/magnets";
import { captionPhotos } from "@/services/ai/caption-photos";
import { claimMagnetGeneration } from "@/services/magnets/server";

export type CaptionResult =
  | { ok: true; title: string; caption: string }
  | { ok: false; reason: "limit" | "invalid" | "unavailable" };

/** ~110 KB of JPEG. The browser sends 512px thumbnails, which are far smaller. */
const MAX_BASE64_LENGTH = 150_000;
const BASE64 = /^[A-Za-z0-9+/]+={0,2}$/;

/**
 * Suggests a title and caption for the visitor's photos.
 *
 * The photos are thumbnails made in the browser. They are passed to the model
 * and dropped: nothing here writes them to disk, the database or a log.
 */
export async function suggestCaption(code: string, photos: string[]): Promise<CaptionResult> {
  if (
    !Array.isArray(photos) ||
    photos.length < 1 ||
    photos.length > MAX_PHOTOS ||
    !photos.every(
      (photo) =>
        typeof photo === "string" &&
        photo.length <= MAX_BASE64_LENGTH &&
        // "/9j/" is the base64 of the JPEG magic bytes FF D8 FF.
        photo.startsWith("/9j/") &&
        BASE64.test(photo),
    )
  ) {
    return { ok: false, reason: "invalid" };
  }

  // Credit first, model second: a request that can't pay never reaches the API.
  if (!(await claimMagnetGeneration(code))) return { ok: false, reason: "limit" };

  const result = await captionPhotos(photos);
  return result ? { ok: true, ...result } : { ok: false, reason: "unavailable" };
}
