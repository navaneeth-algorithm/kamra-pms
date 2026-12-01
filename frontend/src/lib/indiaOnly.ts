/** India-only mode. Every property this install runs is in India, so the
 *  pickers offer India alone: the country choice in Setup and Settings, no
 *  home-currency picker (INR, read-only) and no other country's compliance
 *  pages. Only what is shown changes - the backend packs, stored values and
 *  the Currency Desk are untouched.
 *
 *  To offer every country again, set INDIA_ONLY to false. */
export const INDIA_ONLY = true

export const INDIA = "India"
export const INDIA_CURRENCY = "INR"

/** Does India-only apply here? A property in India, or one still being set
 *  up (no country yet). A property in another country sees everything. */
export function indiaOnly(country?: string | null): boolean {
  return INDIA_ONLY && (!country || country === INDIA)
}

/** Settings pages for another country's compliance, hidden in India-only
 *  mode whatever the property's other settings say. */
export const NON_INDIA_PAGES = new Set(["zatca"])
