import { googleConsentMode, gtagOf } from "../runtime/consent-mode.ts"
import { globals, inputSchema, layerName, text, withQuery } from "../runtime/input-schema.ts"
import type { ScriptRegistryEntry } from "../types.ts"

export interface GoogleAnalyticsInput {
  /** The GA4 measurement id, `G-XXXXXXXXXX`. */
  id: string
  /** The dataLayer's name; default `"dataLayer"`. */
  l?: string
}

/** The `gtag()` commands of Google's tag. */
export interface Gtag {
  (command: "js", date: Date): void
  (command: "config", targetId: string, params?: Record<string, unknown>): void
  (command: "event", name: string, params?: Record<string, unknown>): void
  (command: "set", params: Record<string, unknown>): void
  (command: "consent", mode: "default" | "update", params: Record<string, "granted" | "denied">): void
  (command: "get", targetId: string, field: string, callback: (value: unknown) => void): void
}

export interface GoogleAnalyticsApi {
  gtag: Gtag
  dataLayer: unknown[]
}

/** GA4 through `gtag.js`, as Google's install snippet writes it. */
const googleAnalytics: ScriptRegistryEntry<GoogleAnalyticsInput, GoogleAnalyticsApi> = {
  name: "googleAnalytics",
  schema: /* @__PURE__ */ inputSchema<GoogleAnalyticsInput>({
    id: {
      required: true,
      check: (value) =>
        text(value) ??
        (/^G-[A-Z0-9]+$/.test(value as string)
          ? undefined
          : `${JSON.stringify(value)} is not a GA4 measurement id (G-XXXXXXXXXX)`),
    },
    l: { check: (value) => text(value) ?? layerName(value) },
  }),
  script: ({ id, l }) => ({
    src: withQuery("https://www.googletagmanager.com/gtag/js", { id, l: l === "dataLayer" ? undefined : l }),
    crossorigin: false,
  }),
  setup({ id, l = "dataLayer" }, window) {
    const gtag = gtagOf(window, l)
    gtag("js", new Date())
    gtag("config", id)
  },
  use({ l = "dataLayer" }) {
    const layer = globals(window)[l]
    return Array.isArray(layer) ? { gtag: gtagOf(window, l), dataLayer: layer } : undefined
  },
  trigger: "client",
  hosts: ["www.googletagmanager.com", "www.google-analytics.com", "region1.google-analytics.com"],
  bundle: true,
  consent: ({ l }) => googleConsentMode(l),
  proxy: {
    vendor: "ga",
    upstream: ["https://www.google-analytics.com"],
    privacy: { ip: true, userAgent: true, language: true, screen: true, timezone: true, hardware: true },
    params: {
      language: ["ul"],
      screen: ["sr", "vp"],
      userAgent: ["uafvl", "uapv", "uap"],
      hardware: ["uaa", "uab", "uam", "uaw", "uamb"],
    },
    rewrite: [
      ["https://www.google-analytics.com", "/_hamur/scripts/p/ga"],
      ["https://region1.google-analytics.com", "/_hamur/scripts/p/ga"],
      ["https://analytics.google.com", "/_hamur/scripts/p/ga"],
    ],
  },
}

export default googleAnalytics
