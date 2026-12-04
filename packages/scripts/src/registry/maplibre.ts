import { globals, inputSchema, matching } from "../runtime/input-schema.ts"
import type { ScriptRegistryEntry } from "../types.ts"

export interface MaplibreInput {
  /** The MapLibre GL JS release; default `5.6.0`. */
  version?: string
}

export interface MaplibreApi {
  maplibregl: Record<string, any> & { Map: new (options: Record<string, unknown>) => unknown }
}

/** `maplibre-gl.js` of a release from unpkg; its `maplibre-gl.css` of the same release goes in the page's head. */
const maplibre: ScriptRegistryEntry<MaplibreInput, MaplibreApi> = {
  name: "maplibre",
  schema: /* @__PURE__ */ inputSchema<MaplibreInput>({
    version: { check: (value) => matching(value, /^\d+\.\d+\.\d+(-[\w.]+)?$/, "a release (5.6.0)") },
  }),
  script: ({ version = "5.6.0" }) => ({
    src: `https://unpkg.com/maplibre-gl@${version}/dist/maplibre-gl.js`,
    crossorigin: false,
  }),
  use() {
    const maplibregl = globals(window).maplibregl
    return maplibregl ? { maplibregl } : undefined
  },
  trigger: "manual",
  hosts: ["unpkg.com"],
  bundle: true,
}

export default maplibre
