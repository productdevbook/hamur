import { globals, inputSchema, matching } from "../runtime/input-schema.ts"
import type { ScriptRegistryEntry } from "../types.ts"

export interface SnapchatPixelInput {
  /** The pixel id, a UUID. */
  id: string
}

export interface SnapchatPixelApi {
  snaptr: (command: "init" | "track", ...args: unknown[]) => void
}

type SnaptrShim = ((...args: unknown[]) => void) & {
  handleRequest?: (...args: unknown[]) => void
  queue: unknown[]
}

/** Snap's `scevent.min.js` and the `snaptr` queue of its base code, which runs `init` and a `PAGE_VIEW`. */
const snapchatPixel: ScriptRegistryEntry<SnapchatPixelInput, SnapchatPixelApi> = {
  name: "snapchatPixel",
  schema: /* @__PURE__ */ inputSchema<SnapchatPixelInput>({
    id: {
      required: true,
      check: (value) =>
        matching(value, /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i, "a pixel id (a UUID)"),
    },
  }),
  script: () => ({ src: "https://sc-static.net/scevent.min.js", crossorigin: false }),
  setup({ id }, window) {
    const page = globals(window)
    if (!page.snaptr) {
      const snaptr = function () {
        if (snaptr.handleRequest) snaptr.handleRequest.apply(snaptr, Array.from(arguments))
        else snaptr.queue.push(arguments)
      } as unknown as SnaptrShim
      snaptr.queue = []
      page.snaptr = snaptr
    }
    page.snaptr("init", id)
    page.snaptr("track", "PAGE_VIEW")
  },
  use() {
    const snaptr = globals(window).snaptr
    return typeof snaptr === "function" ? { snaptr } : undefined
  },
  trigger: "client",
  hosts: ["sc-static.net", "tr.snapchat.com"],
}

export default snapchatPixel
