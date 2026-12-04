import type { ConsentListener } from "./consent.ts"

type ConsentModeValue = "granted" | "denied"

/** The Consent Mode v2 keys and the category each follows. */
export interface ConsentModeState {
  analytics_storage: ConsentModeValue
  ad_storage: ConsentModeValue
  ad_user_data: ConsentModeValue
  ad_personalization: ConsentModeValue
}

const DENIED: ConsentModeState = {
  analytics_storage: "denied",
  ad_storage: "denied",
  ad_user_data: "denied",
  ad_personalization: "denied",
}

/** `analytics` → `analytics_storage`; `marketing` → `ad_storage`, `ad_user_data`, `ad_personalization`. */
export function consentModeState(categories: Record<string, boolean>): ConsentModeState {
  const analytics: ConsentModeValue = categories.analytics === true ? "granted" : "denied"
  const marketing: ConsentModeValue = categories.marketing === true ? "granted" : "denied"
  return { analytics_storage: analytics, ad_storage: marketing, ad_user_data: marketing, ad_personalization: marketing }
}

/**
 * Google's `gtag` shim, which pushes its `arguments` (the only shape gtag.js reads from a dataLayer): for `"dataLayer"` the page's
 * `window.gtag`, made when missing; for another layer a shim of its own, as `window.gtag` may push to `dataLayer`.
 */
export function gtagOf(window: Window, dataLayer = "dataLayer"): (...args: unknown[]) => void {
  const page = window as unknown as Record<string, any>
  const layer: unknown[] = (page[dataLayer] ??= [])
  const shim = function gtag() {
    layer.push(arguments)
  }
  return dataLayer === "dataLayer" ? (page.gtag ??= shim) : shim
}

/** What the GA4 and GTM entries send through `gtag`: `default` before consent, `update` on `accept()` and `revoke()`. */
export function googleConsentMode(dataLayer = "dataLayer"): ConsentListener & { default(window: Window): void } {
  return {
    default(window) {
      gtagOf(window, dataLayer)("consent", "default", { ...DENIED })
    },
    accept(categories, window) {
      gtagOf(window, dataLayer)("consent", "update", consentModeState(categories))
    },
    revoke(window) {
      gtagOf(window, dataLayer)("consent", "update", { ...DENIED })
    },
  }
}
