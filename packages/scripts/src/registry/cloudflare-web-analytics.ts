import { flag, globals, inputSchema, text } from "../runtime/input-schema.ts"
import type { ScriptRegistryEntry } from "../types.ts"

export interface CloudflareWebAnalyticsInput {
  /** The site's beacon token. */
  token: string
  /** `false` stops counting client navigations; the beacon's default is `true`. */
  spa?: boolean
}

export interface CloudflareWebAnalyticsApi {
  __cfBeacon: { token: string; spa?: boolean }
}

/** Cloudflare's beacon with `data-cf-beacon`; it takes no calls. */
const cloudflareWebAnalytics: ScriptRegistryEntry<CloudflareWebAnalyticsInput, CloudflareWebAnalyticsApi> = {
  name: "cloudflareWebAnalytics",
  schema: /* @__PURE__ */ inputSchema<CloudflareWebAnalyticsInput>({
    token: { required: true, check: text },
    spa: { check: flag },
  }),
  script: ({ token, spa }) => ({
    src: "https://static.cloudflareinsights.com/beacon.min.js",
    defer: true,
    crossorigin: false,
    "data-cf-beacon": JSON.stringify(spa === undefined ? { token } : { token, spa }),
  }),
  use() {
    const beacon = globals(window).__cfBeacon
    return beacon ? { __cfBeacon: beacon } : undefined
  },
  trigger: "client",
  hosts: ["static.cloudflareinsights.com", "cloudflareinsights.com"],
  bundle: true,
}

export default cloudflareWebAnalytics
