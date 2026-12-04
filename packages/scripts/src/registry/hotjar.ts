import { globals, inputSchema, numericId } from "../runtime/input-schema.ts"
import type { ScriptRegistryEntry } from "../types.ts"

export interface HotjarInput {
  /** The site id. */
  id: string | number
  /** The snippet version; default `6`. */
  sv?: number
}

export interface HotjarApi {
  hj: (command: "event" | "identify" | "stateChange", ...args: unknown[]) => void
}

/** Hotjar's `hotjar-<id>.js` with `_hjSettings` and the `hj` queue, as its tracking code writes them. */
const hotjar: ScriptRegistryEntry<HotjarInput, HotjarApi> = {
  name: "hotjar",
  schema: /* @__PURE__ */ inputSchema<HotjarInput>({
    id: { required: true, check: numericId },
    sv: {
      check: (value) =>
        typeof value === "number" && Number.isInteger(value) && value > 0
          ? undefined
          : `must be a positive integer (got ${JSON.stringify(value)})`,
    },
  }),
  script: ({ id, sv = 6 }) => ({ src: `https://static.hotjar.com/c/hotjar-${id}.js?sv=${sv}`, crossorigin: false }),
  setup({ id, sv = 6 }, window) {
    const page = globals(window)
    page.hj ??= function hj() {
      ;(page.hj.q ??= []).push(arguments)
    }
    page._hjSettings = { hjid: Number(id), hjsv: sv }
  },
  use() {
    const hj = globals(window).hj
    return typeof hj === "function" ? { hj } : undefined
  },
  trigger: "client",
  hosts: ["static.hotjar.com", "script.hotjar.com", "in.hotjar.com"],
}

export default hotjar
