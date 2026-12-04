import { globals, inputSchema } from "../runtime/input-schema.ts"
import type { ScriptRegistryEntry } from "../types.ts"

/** The player API takes no input; a player gets its video in `new Vimeo.Player(el, { id })`. */
export type VimeoPlayerInput = Record<string, never>

export interface VimeoPlayerApi {
  Vimeo: { Player: new (element: string | Element, options?: Record<string, unknown>) => unknown }
}

/** Vimeo's Player SDK (`player.js`). */
const vimeoPlayer: ScriptRegistryEntry<VimeoPlayerInput, VimeoPlayerApi> = {
  name: "vimeoPlayer",
  schema: /* @__PURE__ */ inputSchema<VimeoPlayerInput>({}),
  script: () => ({ src: "https://player.vimeo.com/api/player.js", crossorigin: false }),
  use() {
    const Vimeo = globals(window).Vimeo
    return Vimeo ? { Vimeo } : undefined
  },
  trigger: "manual",
  hosts: ["player.vimeo.com", "i.vimeocdn.com"],
}

export default vimeoPlayer
