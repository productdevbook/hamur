import { globals, inputSchema, matching, withQuery } from "../runtime/input-schema.ts"
import type { ScriptRegistryEntry } from "../types.ts"

export interface GoogleAdsenseInput {
  /** The publisher id, `ca-pub-` and the digits. */
  client: string
}

export interface GoogleAdsenseApi {
  adsbygoogle: { push(parameters: Record<string, unknown>): number }
}

/** AdSense's `adsbygoogle.js?client=`; each `<ins class="adsbygoogle">` is filled by `adsbygoogle.push({})`. */
const googleAdsense: ScriptRegistryEntry<GoogleAdsenseInput, GoogleAdsenseApi> = {
  name: "googleAdsense",
  schema: /* @__PURE__ */ inputSchema<GoogleAdsenseInput>({
    client: {
      required: true,
      check: (value) => matching(value, /^ca-pub-\d{10,20}$/, "a publisher id (ca-pub-0000000000000000)"),
    },
  }),
  script: ({ client }) => ({
    src: withQuery("https://pagead2.googlesyndication.com/pagead/js/adsbygoogle.js", { client }),
  }),
  setup(_input, window) {
    globals(window).adsbygoogle ??= []
  },
  use() {
    const adsbygoogle = globals(window).adsbygoogle
    return adsbygoogle ? { adsbygoogle } : undefined
  },
  trigger: "client",
  hosts: ["pagead2.googlesyndication.com", "googleads.g.doubleclick.net", "tpc.googlesyndication.com"],
}

export default googleAdsense
