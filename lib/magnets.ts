/**
 * Souvenir magnets: shared by the /m/<code> page, the caption action and
 * scripts/generate-magnets.mjs (which keeps its own copy of the alphabet,
 * since a .mjs script can't import this file).
 */

/** No 0/O, 1/I/L: a code read off a scratched magnet can still be typed. */
export const MAGNET_CODE_PATTERN = /^[A-HJKMNP-Z2-9]{6}$/;

/**
 * AI captions one magnet can request. The caption is editable by hand, so this
 * only bounds what a single magnet (or a leaked code) can cost.
 */
export const MAX_GENERATIONS_PER_MAGNET = 5;

export const MAX_PHOTOS = 3;

export const MAGNET_DESIGNS = {
  faro: {
    label: "El Faro",
    image: "/images/magnet/magnet-1.jpg",
    alt: "Cerro del Crestón and its lighthouse at sunset, rising out of the Pacific at the harbour entrance.",
  },
  sunset: {
    label: "Sunset over the bay",
    image: "/images/magnet/magnet-2.jpg",
    alt: "An orange sunset over a curved Mazatlán beach, white houses climbing the hill behind it.",
  },
  cathedral: {
    label: "The cathedral",
    image: "/images/magnet/magnet-3.webp",
    alt: "Mazatlán's cathedral, yellow twin towers against a deep blue sky, with palms in the plaza.",
  },
} as const;

export type MagnetDesign = keyof typeof MAGNET_DESIGNS;

export function isMagnetDesign(value: string): value is MagnetDesign {
  return value in MAGNET_DESIGNS;
}

/** Uppercases and validates. Returns null for anything that isn't a code. */
export function normalizeMagnetCode(raw: string): string | null {
  const code = raw.trim().toUpperCase();
  return MAGNET_CODE_PATTERN.test(code) ? code : null;
}
