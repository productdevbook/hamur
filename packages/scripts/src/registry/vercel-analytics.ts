import { flag, globals, inputSchema, oneOf } from "../runtime/input-schema.ts"
import type { ScriptInput, ScriptRegistryEntry } from "../types.ts"

export interface VercelAnalyticsInput {
  /** `"development"` loads the debug script from Vercel's CDN; `"auto"` (default) and `"production"` the app's own `/_vercel/insights/script.js`, which a Vercel deployment serves. */
  mode?: "auto" | "development" | "production"
  /** `false` silences the debug script's logs. */
  debug?: boolean
}

export interface VercelAnalyticsApi {
  va: (event: "event" | "pageview" | "beforeSend", properties?: unknown) => void
}

/** Vercel Web Analytics with its `va` queue. */
const vercelAnalytics: ScriptRegistryEntry<VercelAnalyticsInput, VercelAnalyticsApi> = {
  name: "vercelAnalytics",
  schema: /* @__PURE__ */ inputSchema<VercelAnalyticsInput>({
    mode: { check: (value) => oneOf(value, ["auto", "development", "production"]) },
    debug: { check: flag },
  }),
  script({ mode, debug }) {
    if (mode !== "development") return { src: "/_vercel/insights/script.js", defer: true }
    const script: ScriptInput = {
      src: "https://va.vercel-scripts.com/v1/script.debug.js",
      defer: true,
      crossorigin: false,
    }
    if (debug === false) script["data-debug"] = "false"
    return script
  },
  setup(_input, window) {
    const page = globals(window)
    page.va ??= function va() {
      ;(page.vaq ??= []).push(arguments)
    }
  },
  use() {
    const va = globals(window).va
    return typeof va === "function" ? { va } : undefined
  },
  trigger: "client",
  hosts: ["va.vercel-scripts.com"],
}

export default vercelAnalytics
