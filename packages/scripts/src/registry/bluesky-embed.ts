import { inputSchema } from "../runtime/input-schema.ts"
import type { ScriptRegistryEntry } from "../types.ts"

/** The script takes no input; it turns each `blockquote.bluesky-embed` of the page into a post. */
export type BlueskyEmbedInput = Record<string, never>

export type BlueskyEmbedApi = Record<string, never>

/** Bluesky's `embed.js`; it scans the page when it loads and has no documented page API. */
const blueskyEmbed: ScriptRegistryEntry<BlueskyEmbedInput, BlueskyEmbedApi> = {
  name: "blueskyEmbed",
  schema: /* @__PURE__ */ inputSchema<BlueskyEmbedInput>({}),
  script: () => ({ src: "https://embed.bsky.app/static/embed.js", crossorigin: false }),
  use: () => undefined,
  trigger: "manual",
  hosts: ["embed.bsky.app", "public.api.bsky.app"],
}

export default blueskyEmbed
