import { globals, httpURL, inputSchema, text, texts } from "../runtime/input-schema.ts"
import type { ScriptInput, ScriptRegistryEntry } from "../types.ts"

export interface UmamiAnalyticsInput {
  /** The website's id, a UUID. */
  websiteId: string
  /** A self-hosted instance; default `https://cloud.umami.is`. */
  hostUrl?: string
  /** Track only on these hostnames (`data-domains`). */
  domains?: string[]
}

export interface UmamiAnalyticsApi {
  umami: {
    track(event?: string | Record<string, unknown>, data?: Record<string, unknown>): void
    identify(id: string | Record<string, unknown>, data?: Record<string, unknown>): void
  }
}

/** Umami's tracker with `data-website-id`; it has no queue, so calls wait in the script proxy. */
const umamiAnalytics: ScriptRegistryEntry<UmamiAnalyticsInput, UmamiAnalyticsApi> = {
  name: "umamiAnalytics",
  schema: /* @__PURE__ */ inputSchema<UmamiAnalyticsInput>({
    websiteId: {
      required: true,
      check: (value) =>
        text(value) ??
        (/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(value as string)
          ? undefined
          : `${JSON.stringify(value)} is not a website id (a UUID)`),
    },
    hostUrl: { check: httpURL },
    domains: { check: texts },
  }),
  script({ websiteId, hostUrl = "https://cloud.umami.is", domains }) {
    const host = hostUrl.replace(/\/+$/, "")
    // The tracker sends to its own origin unless data-host-url names one, which a first-party copy (scripts.bundle) would break.
    const script: ScriptInput = {
      src: `${host}/script.js`,
      defer: true,
      crossorigin: false,
      "data-website-id": websiteId,
      "data-host-url": host,
    }
    if (domains) script["data-domains"] = domains.join(",")
    return script
  },
  use() {
    const umami = globals(window).umami
    return umami ? { umami } : undefined
  },
  trigger: "client",
  hosts: ["cloud.umami.is"],
  bundle: true,
  proxy: {
    vendor: "umami",
    upstream: ["https://cloud.umami.is"],
    privacy: {},
    params: { language: ["payload.language"], screen: ["payload.screen"] },
  },
}

export default umamiAnalytics
