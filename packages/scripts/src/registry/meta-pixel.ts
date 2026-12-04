import { globals, inputSchema, numericId } from "../runtime/input-schema.ts"
import type { ScriptRegistryEntry } from "../types.ts"

export interface MetaPixelInput {
  /** The pixel id. */
  id: string | number
}

export interface Fbq {
  (command: "init", pixelId: string, userData?: Record<string, unknown>): void
  (command: "track", event: string, parameters?: Record<string, unknown>): void
  (command: "trackCustom", event: string, parameters?: Record<string, unknown>): void
  (command: "consent", action: "grant" | "revoke"): void
}

type FbqShim = Fbq & {
  callMethod?: (...args: unknown[]) => void
  queue: unknown[]
  push: FbqShim
  loaded: boolean
  version: string
}

export interface MetaPixelApi {
  fbq: Fbq
}

/** Meta's `fbevents.js` and the `fbq` queue of its base code, which runs `init` and a `PageView`. */
const metaPixel: ScriptRegistryEntry<MetaPixelInput, MetaPixelApi> = {
  name: "metaPixel",
  schema: /* @__PURE__ */ inputSchema<MetaPixelInput>({
    id: { required: true, check: numericId },
  }),
  script: () => ({ src: "https://connect.facebook.net/en_US/fbevents.js", crossorigin: false }),
  setup({ id }, window) {
    const page = globals(window)
    if (!page.fbq) {
      const fbq = function () {
        if (fbq.callMethod) fbq.callMethod.apply(fbq, Array.from(arguments))
        else fbq.queue.push(arguments)
      } as unknown as FbqShim
      page._fbq ??= fbq
      fbq.push = fbq
      fbq.loaded = true
      fbq.version = "2.0"
      fbq.queue = []
      page.fbq = fbq
    }
    page.fbq("init", String(id))
    page.fbq("track", "PageView")
  },
  use() {
    const fbq = globals(window).fbq
    return typeof fbq === "function" ? { fbq } : undefined
  },
  trigger: "client",
  hosts: ["connect.facebook.net", "www.facebook.com"],
  bundle: true,
}

export default metaPixel
