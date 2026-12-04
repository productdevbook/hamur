import { globals, inputSchema, matching, withQuery } from "../runtime/input-schema.ts"
import type { ScriptRegistryEntry } from "../types.ts"

export interface TiktokPixelInput {
  /** The pixel code. */
  id: string
}

export interface TiktokPixelApi {
  ttq: {
    page(): void
    track(event: string, parameters?: Record<string, unknown>): void
    identify(parameters: Record<string, unknown>): void
    holdConsent(): void
    grantConsent(): void
    revokeConsent(): void
  }
}

const EVENTS = "https://analytics.tiktok.com/i18n/pixel/events.js"

const METHODS = [
  "page",
  "track",
  "identify",
  "instances",
  "debug",
  "on",
  "off",
  "once",
  "ready",
  "alias",
  "group",
  "enableCookie",
  "disableCookie",
  "holdConsent",
  "revokeConsent",
  "grantConsent",
]

/** TikTok's `events.js?sdkid=<id>&lib=ttq` and the `ttq` queue of its base code, which runs `load` and a `page` call. */
const tiktokPixel: ScriptRegistryEntry<TiktokPixelInput, TiktokPixelApi> = {
  name: "tiktokPixel",
  schema: /* @__PURE__ */ inputSchema<TiktokPixelInput>({
    id: { required: true, check: (value) => matching(value, /^[A-Z0-9]{8,40}$/i, "a pixel code") },
  }),
  script: ({ id }) => ({ src: withQuery(EVENTS, { sdkid: id, lib: "ttq" }), crossorigin: false }),
  setup({ id }, window) {
    const page = globals(window)
    page.TiktokAnalyticsObject = "ttq"
    const ttq: any = (page.ttq ??= [])
    const first = !ttq.methods
    if (first) {
      ttq.methods = METHODS
      for (const method of METHODS) ttq[method] = (...args: unknown[]) => ttq.push([method, ...args])
    }
    ;(ttq._i ??= {})[id] = Object.assign([], { _u: EVENTS })
    ;(ttq._t ??= {})[id] = Date.now()
    ;(ttq._o ??= {})[id] = {}
    if (first) ttq.page()
  },
  use() {
    const ttq = globals(window).ttq
    return ttq && typeof ttq.track === "function" ? { ttq } : undefined
  },
  trigger: "client",
  hosts: ["analytics.tiktok.com", "business-api.tiktok.com"],
}

export default tiktokPixel
