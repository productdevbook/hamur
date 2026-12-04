import { globals, inputSchema, matching } from "../runtime/input-schema.ts"
import type { ScriptRegistryEntry } from "../types.ts"

export interface XPixelInput {
  /** The pixel id. */
  id: string
}

export interface XPixelApi {
  twq: (command: "config" | "event", ...args: unknown[]) => void
}

type TwqShim = ((...args: unknown[]) => void) & {
  exe?: (...args: unknown[]) => void
  queue: unknown[]
  version: string
}

/** X's `uwt.js` and the `twq` queue of its base code, which runs `config`. */
const xPixel: ScriptRegistryEntry<XPixelInput, XPixelApi> = {
  name: "xPixel",
  schema: /* @__PURE__ */ inputSchema<XPixelInput>({
    id: { required: true, check: (value) => matching(value, /^[a-z0-9]{4,}$/i, "a pixel id") },
  }),
  script: () => ({ src: "https://static.ads-twitter.com/uwt.js", crossorigin: false }),
  setup({ id }, window) {
    const page = globals(window)
    if (!page.twq) {
      const twq = function () {
        if (twq.exe) twq.exe.apply(twq, Array.from(arguments))
        else twq.queue.push(arguments)
      } as unknown as TwqShim
      twq.version = "1.1"
      twq.queue = []
      page.twq = twq
    }
    page.twq("config", id)
  },
  use() {
    const twq = globals(window).twq
    return typeof twq === "function" ? { twq } : undefined
  },
  trigger: "client",
  hosts: ["static.ads-twitter.com", "analytics.twitter.com"],
}

export default xPixel
