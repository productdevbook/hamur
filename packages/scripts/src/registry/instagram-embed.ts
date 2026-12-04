import { globals, inputSchema } from "../runtime/input-schema.ts"
import type { ScriptRegistryEntry } from "../types.ts"

/** The script takes no input; it turns each `blockquote.instagram-media` of the page into a post. */
export type InstagramEmbedInput = Record<string, never>

export interface InstagramEmbedApi {
  instgrm: { Embeds: { process(): void } }
}

/** Instagram's `embed.js`; `instgrm.Embeds.process()` renders the blockquotes added after it loaded. */
const instagramEmbed: ScriptRegistryEntry<InstagramEmbedInput, InstagramEmbedApi> = {
  name: "instagramEmbed",
  schema: /* @__PURE__ */ inputSchema<InstagramEmbedInput>({}),
  script: () => ({ src: "https://www.instagram.com/embed.js", crossorigin: false }),
  use() {
    const instgrm = globals(window).instgrm
    return instgrm ? { instgrm } : undefined
  },
  trigger: "manual",
  hosts: ["www.instagram.com"],
}

export default instagramEmbed
