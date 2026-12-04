import { globals, inputSchema, matching } from "../runtime/input-schema.ts"
import type { ScriptRegistryEntry } from "../types.ts"

export interface LeafletInput {
  /** The Leaflet release; default `1.9.4`. */
  version?: string
}

export interface LeafletApi {
  L: Record<string, any> & { map(element: string | Element, options?: Record<string, unknown>): unknown }
}

/** `leaflet.js` of a release from unpkg; its `leaflet.css` of the same release goes in the page's head. */
const leaflet: ScriptRegistryEntry<LeafletInput, LeafletApi> = {
  name: "leaflet",
  schema: /* @__PURE__ */ inputSchema<LeafletInput>({
    version: { check: (value) => matching(value, /^\d+\.\d+\.\d+(-[\w.]+)?$/, "a release (1.9.4)") },
  }),
  script: ({ version = "1.9.4" }) => ({
    src: `https://unpkg.com/leaflet@${version}/dist/leaflet.js`,
    crossorigin: false,
  }),
  use() {
    const L = globals(window).L
    return L && typeof L.map === "function" ? { L } : undefined
  },
  trigger: "manual",
  hosts: ["unpkg.com"],
  bundle: true,
}

export default leaflet
