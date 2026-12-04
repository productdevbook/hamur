import { globals, inputSchema, numericId } from "../runtime/input-schema.ts"
import type { ScriptRegistryEntry } from "../types.ts"

export interface BingUetInput {
  /** The UET tag id. */
  id: string | number
}

export interface BingUetApi {
  uetq: { push(command: string, ...args: unknown[]): void }
}

/** Microsoft's `bat.js`; as in its snippet, `new UET({ ti })` takes the queued calls and runs `pageLoad` once the file loaded. */
const bingUet: ScriptRegistryEntry<BingUetInput, BingUetApi> = {
  name: "bingUet",
  schema: /* @__PURE__ */ inputSchema<BingUetInput>({
    id: { required: true, check: numericId },
  }),
  script: () => ({ src: "https://bat.bing.com/bat.js", crossorigin: false }),
  setup(_input, window) {
    globals(window).uetq ??= []
  },
  use({ id }) {
    const page = globals(window)
    if (Array.isArray(page.uetq)) {
      if (typeof page.UET !== "function") return undefined
      page.uetq = new page.UET({ ti: String(id), enableAutoSpaTracking: true, q: page.uetq })
      page.uetq.push("pageLoad")
    }
    return page.uetq ? { uetq: page.uetq } : undefined
  },
  trigger: "client",
  hosts: ["bat.bing.com", "bat.r.msn.com"],
}

export default bingUet
