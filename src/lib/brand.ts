/**
 * ============================================================================
 *  WHITE-LABEL CLINIC CONFIG — EDIT THIS ONE FILE TO REBRAND THE ENTIRE APP
 * ============================================================================
 *
 *  This is a white-label clinic loyalty & rewards platform.
 *  Change the values below to match your clinic — everything else
 *  (colors, logo, services, rewards) is documented in CUSTOMIZE.md.
 *
 *  ── What to customize ──────────────────────────────────────────
 *    1. name / nameAr      → your clinic name (English + Arabic)
 *    2. tagline / taglineAr→ short marketing tagline
 *    3. description        → SEO meta description
 *    4. logo               → drop a logo file in /public and update the path
 *    5. emailDomain        → ONLY if this is a brand-new deployment
 *                            (existing accounts are keyed to this domain)
 *
 *  After editing, rebuild:  npm run build
 * ============================================================================
 */

export const BRAND = {
  /** Public-facing clinic name (English). Default is a neutral placeholder —
   *  replace with your clinic's name, e.g. "Smile Dental Clinic". */
  name: "Clinic Rewards",

  /** Public-facing clinic name (Arabic) — used in RTL mode. */
  nameAr: "مكافآت العيادة",

  /** Short marketing tagline (English). */
  tagline: 'Your Health, Rewarded.',

  /** Short marketing tagline (Arabic). */
  taglineAr: 'صحتك تُكافئ.',

  /** SEO meta description (shown in search results / browser tab). */
  description:
    'Earn points, play games, and unlock rewards at your clinic. A patient loyalty program for clinics, dental offices, and medical centers.',

  /**
   * Internal fake email domain used for phone-based auth.
   * Supabase Auth requires an email, but this app logs in by phone number,
   * so we synthesize `{phone}@{emailDomain}` under the hood.
   *
   * Users never see this. DO NOT change it after going live — existing
   * patient accounts are keyed to this domain. For a brand-new deployment
   * you can set it to anything, e.g. `yourclinic.local`.
   */
  emailDomain: 'clinicrewards.local',

  /** Supabase Storage bucket name for service item images (must match schema.sql) */
  storageBucket: 'menu-images',
} as const;

/** The synthesized auth email for a phone number (internal use) */
export function phoneToEmail(phone: string): string {
  return `${phone}@${BRAND.emailDomain}`;
}
