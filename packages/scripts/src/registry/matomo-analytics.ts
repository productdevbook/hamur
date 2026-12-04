import { globals, httpURL, inputSchema, numericId } from "../runtime/input-schema.ts"
import type { ScriptRegistryEntry } from "../types.ts"

export interface MatomoAnalyticsInput {
  /** The Matomo instance: `https://example.matomo.cloud/`. */
  matomoUrl: string
  siteId: string | number
  /** Where hits go; default `<matomoUrl>matomo.php`. */
  trackerUrl?: string
}

export interface MatomoAnalyticsApi {
  _paq: { push(command: unknown[]): void }
}

const base = (url: string): string => (url.endsWith("/") ? url : `${url}/`)

/** Matomo's `matomo.js` and the `_paq` commands of its tracking code. */
const matomoAnalytics: ScriptRegistryEntry<MatomoAnalyticsInput, MatomoAnalyticsApi> = {
  name: "matomoAnalytics",
  schema: /* @__PURE__ */ inputSchema<MatomoAnalyticsInput>({
    matomoUrl: { required: true, check: httpURL },
    siteId: { required: true, check: numericId },
    trackerUrl: { check: httpURL },
  }),
  script: ({ matomoUrl }) => ({ src: `${base(matomoUrl)}matomo.js`, crossorigin: false }),
  setup({ matomoUrl, siteId, trackerUrl }, window) {
    const paq: unknown[][] = (globals(window)._paq ??= [])
    paq.push(
      ["trackPageView"],
      ["enableLinkTracking"],
      ["setTrackerUrl", trackerUrl ?? `${base(matomoUrl)}matomo.php`],
      ["setSiteId", String(siteId)],
    )
  },
  use() {
    const paq = globals(window)._paq
    return paq ? { _paq: paq } : undefined
  },
  trigger: "client",
  hosts: [],
}

export default matomoAnalytics
