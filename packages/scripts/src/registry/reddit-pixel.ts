import { globals, inputSchema, matching } from "../runtime/input-schema.ts"
import type { ScriptRegistryEntry } from "../types.ts"

export interface RedditPixelInput {
  /** The pixel id: `a2_…`, or `t2_…` of an older pixel. */
  id: string
}

export interface RedditPixelApi {
  rdt: (command: "init" | "track" | "disableFirstPartyCookies", ...args: unknown[]) => void
}

type RdtShim = ((...args: unknown[]) => void) & {
  sendEvent?: (...args: unknown[]) => void
  callQueue: unknown[]
}

/** Reddit's `pixel.js` and the `rdt` queue of its base code, which runs `init` and a `PageVisit`. */
const redditPixel: ScriptRegistryEntry<RedditPixelInput, RedditPixelApi> = {
  name: "redditPixel",
  schema: /* @__PURE__ */ inputSchema<RedditPixelInput>({
    id: { required: true, check: (value) => matching(value, /^[at]2_[a-z0-9]+$/i, "a pixel id (a2_…)") },
  }),
  script: () => ({ src: "https://www.redditstatic.com/ads/pixel.js", crossorigin: false }),
  setup({ id }, window) {
    const page = globals(window)
    if (!page.rdt) {
      const rdt = function () {
        if (rdt.sendEvent) rdt.sendEvent.apply(rdt, Array.from(arguments))
        else rdt.callQueue.push(arguments)
      } as unknown as RdtShim
      rdt.callQueue = []
      page.rdt = rdt
    }
    page.rdt("init", id)
    page.rdt("track", "PageVisit")
  },
  use() {
    const rdt = globals(window).rdt
    return typeof rdt === "function" ? { rdt } : undefined
  },
  trigger: "client",
  hosts: ["www.redditstatic.com", "pixel-config.reddit.com", "alb.reddit.com"],
}

export default redditPixel
