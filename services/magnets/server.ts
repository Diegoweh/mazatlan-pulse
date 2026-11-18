import "server-only";

import {
  MAX_GENERATIONS_PER_MAGNET,
  isMagnetDesign,
  normalizeMagnetCode,
  type MagnetDesign,
} from "@/lib/magnets";
import { getAdminSupabase } from "@/lib/supabase/admin";

/**
 * Counts a scan and returns the magnet's design, or null when the code is
 * unknown or its batch was disabled. service_role only: the table has no anon
 * policy, so codes can't be listed or guessed-and-confirmed from a browser
 * except one request at a time through this page.
 */
export async function recordMagnetScan(rawCode: string): Promise<MagnetDesign | null> {
  const code = normalizeMagnetCode(rawCode);
  if (!code) return null;

  const { data, error } = await getAdminSupabase().rpc("record_magnet_scan", {
    magnet_code: code,
  });
  if (error) {
    console.error("[magnets] record_magnet_scan failed:", error.message);
    return null;
  }
  return data && isMagnetDesign(data) ? data : null;
}

/** Takes one AI caption credit. False when the code is invalid or used up. */
export async function claimMagnetGeneration(rawCode: string): Promise<boolean> {
  const code = normalizeMagnetCode(rawCode);
  if (!code) return false;

  const { data, error } = await getAdminSupabase().rpc("claim_magnet_generation", {
    magnet_code: code,
    max_generations: MAX_GENERATIONS_PER_MAGNET,
  });
  if (error) {
    console.error("[magnets] claim_magnet_generation failed:", error.message);
    return false;
  }
  return data === true;
}
