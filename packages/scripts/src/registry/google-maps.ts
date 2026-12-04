import { globals, inputSchema, text, texts, withQuery } from "../runtime/input-schema.ts"
import type { ScriptRegistryEntry } from "../types.ts"

export interface GoogleMapsInput {
  apiKey: string
  /** `["places", "marker"]`; with `loading=async`, `google.maps.importLibrary` loads others later. */
  libraries?: string[]
  language?: string
  region?: string
}

export interface GoogleMapsApi {
  maps: { importLibrary(name: string): Promise<unknown> } & Record<string, unknown>
}

/** The Maps JavaScript API with `loading=async`; the request keeps the page's origin as referrer, which a key restricted to the site's referrers needs. */
const googleMaps: ScriptRegistryEntry<GoogleMapsInput, GoogleMapsApi> = {
  name: "googleMaps",
  schema: /* @__PURE__ */ inputSchema<GoogleMapsInput>({
    apiKey: { required: true, check: text },
    libraries: { check: texts },
    language: { check: text },
    region: { check: text },
  }),
  script: ({ apiKey, libraries, language, region }) => ({
    src: withQuery("https://maps.googleapis.com/maps/api/js", {
      key: apiKey,
      loading: "async",
      libraries: libraries?.join(","),
      language,
      region,
    }),
    crossorigin: false,
    referrerpolicy: "strict-origin-when-cross-origin",
  }),
  use() {
    const maps = globals(window).google?.maps
    return maps ? { maps } : undefined
  },
  trigger: "manual",
  hosts: ["maps.googleapis.com", "maps.gstatic.com"],
}

export default googleMaps
