import { globals, httpURL, inputSchema, text, texts } from "../runtime/input-schema.ts"
import type { ScriptRegistryEntry } from "../types.ts"

export interface PlausibleAnalyticsInput {
  /** The site's domain as Plausible lists it: `example.com`. */
  domain: string
  /** Script extensions, joined into the file name: `["hash", "outbound-links"]` loads `script.hash.outbound-links.js`. */
  extensions?: string[]
  /** A self-hosted instance or a proxy; default `https://plausible.io`. */
  apiHost?: string
}

export interface PlausibleEventOptions {
  props?: Record<string, string | number | boolean>
  revenue?: { currency: string; amount: number }
  u?: string
  callback?: () => void
}

export interface PlausibleAnalyticsApi {
  plausible: (event: string, options?: PlausibleEventOptions) => void
}

/** Plausible's script with `data-domain` and its queue function. */
const plausibleAnalytics: ScriptRegistryEntry<PlausibleAnalyticsInput, PlausibleAnalyticsApi> = {
  name: "plausibleAnalytics",
  schema: /* @__PURE__ */ inputSchema<PlausibleAnalyticsInput>({
    domain: { required: true, check: text },
    extensions: { check: texts },
    apiHost: { check: httpURL },
  }),
  script: ({ domain, extensions = [], apiHost = "https://plausible.io" }) => {
    const host = apiHost.replace(/\/+$/, "")
    // The script posts to its own origin unless data-api names one, which a first-party copy (scripts.bundle) would break.
    return {
      src: `${host}/js/${["script", ...extensions].join(".")}.js`,
      defer: true,
      crossorigin: false,
      "data-domain": domain,
      "data-api": `${host}/api/event`,
    }
  },
  setup(_input, window) {
    const page = globals(window)
    page.plausible ??= function plausible() {
      ;(page.plausible.q ??= []).push(arguments)
    }
  },
  use() {
    const plausible = globals(window).plausible
    return typeof plausible === "function" ? { plausible } : undefined
  },
  trigger: "client",
  hosts: ["plausible.io"],
  bundle: true,
  proxy: {
    vendor: "plausible",
    upstream: ["https://plausible.io"],
    privacy: {},
    params: { screen: ["w"] },
  },
}

export default plausibleAnalytics
