import { globals, inputSchema } from "../runtime/input-schema.ts"
import type { ScriptRegistryEntry } from "../types.ts"

/** The iframe API takes no input; a player gets its video in `new YT.Player(el, { videoId })`. */
export type YoutubePlayerInput = Record<string, never>

export interface YoutubePlayerApi {
  YT: {
    Player: new (element: string | Element, options: Record<string, unknown>) => unknown
    loaded?: number
    ready?(callback: () => void): void
  }
}

/** YouTube's IFrame Player API (`iframe_api`); `YT.ready(callback)` runs once the API finished loading its own files. */
const youtubePlayer: ScriptRegistryEntry<YoutubePlayerInput, YoutubePlayerApi> = {
  name: "youtubePlayer",
  schema: /* @__PURE__ */ inputSchema<YoutubePlayerInput>({}),
  script: () => ({ src: "https://www.youtube.com/iframe_api", crossorigin: false }),
  use() {
    const YT = globals(window).YT
    return YT ? { YT } : undefined
  },
  trigger: "manual",
  hosts: ["www.youtube.com", "www.youtube-nocookie.com", "i.ytimg.com"],
}

export default youtubePlayer
