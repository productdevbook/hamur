import { globals, inputSchema } from "../runtime/input-schema.ts"
import type { ScriptRegistryEntry } from "../types.ts"

/** The script takes no input; it turns each `blockquote.twitter-tweet` of the page into a post. */
export type XEmbedInput = Record<string, never>

export interface XEmbedApi {
  twttr: {
    widgets: {
      load(element?: Element): void
      createTweet(tweetId: string, container: Element, options?: Record<string, unknown>): Promise<Element | undefined>
      createTimeline(
        source: Record<string, unknown>,
        container: Element,
        options?: Record<string, unknown>,
      ): Promise<Element | undefined>
    }
    ready(callback: (twttr: unknown) => void): void
  }
}

/** `widgets.js` of the embed code, with its `twttr.ready` queue; `twttr.widgets.load(element)` renders posts added later. */
const xEmbed: ScriptRegistryEntry<XEmbedInput, XEmbedApi> = {
  name: "xEmbed",
  schema: /* @__PURE__ */ inputSchema<XEmbedInput>({}),
  script: () => ({ src: "https://platform.twitter.com/widgets.js", crossorigin: false }),
  setup(_input, window) {
    const page = globals(window)
    if (page.twttr) return
    const twttr: any = { _e: [] }
    twttr.ready = (callback: unknown) => twttr._e.push(callback)
    page.twttr = twttr
  },
  use() {
    const twttr = globals(window).twttr
    return twttr?.widgets ? { twttr } : undefined
  },
  trigger: "manual",
  hosts: ["platform.twitter.com", "syndication.twitter.com"],
}

export default xEmbed
