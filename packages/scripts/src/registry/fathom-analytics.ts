import { flag, globals, inputSchema, oneOf, text } from "../runtime/input-schema.ts"
import type { ScriptInput, ScriptRegistryEntry } from "../types.ts"

export interface FathomAnalyticsInput {
  /** The site id. */
  site: string
  /** How a client navigation is seen (`data-spa`). */
  spa?: "auto" | "history" | "hash"
  /** Skip visitors with Do Not Track on (`data-honor-dnt`). */
  honorDNT?: boolean
}

export interface FathomAnalyticsApi {
  fathom: {
    trackPageview(options?: { url?: string; referrer?: string }): void
    trackEvent(name: string, options?: { _value?: number }): void
    blockTrackingForMe(): void
    enableTrackingForMe(): void
  }
}

/** Fathom's script with `data-site`; it has no queue, so calls wait in the script proxy. */
const fathomAnalytics: ScriptRegistryEntry<FathomAnalyticsInput, FathomAnalyticsApi> = {
  name: "fathomAnalytics",
  schema: /* @__PURE__ */ inputSchema<FathomAnalyticsInput>({
    site: { required: true, check: text },
    spa: { check: (value) => oneOf(value, ["auto", "history", "hash"]) },
    honorDNT: { check: flag },
  }),
  script({ site, spa, honorDNT }) {
    const script: ScriptInput = {
      src: "https://cdn.usefathom.com/script.js",
      defer: true,
      crossorigin: false,
      "data-site": site,
    }
    if (spa) script["data-spa"] = spa
    if (honorDNT) script["data-honor-dnt"] = "true"
    return script
  },
  use() {
    const fathom = globals(window).fathom
    return fathom ? { fathom } : undefined
  },
  trigger: "client",
  hosts: ["cdn.usefathom.com"],
}

export default fathomAnalytics
