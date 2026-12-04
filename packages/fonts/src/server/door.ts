/// <reference path="../env.d.ts" />
import preloads from "#hamur/fonts/preloads"
import { definePlugin, defineServer } from "hamur/server"
import { insertFontPreloads } from "./preload.ts"

export default defineServer({
  plugins: [
    definePlugin((server) => {
      if (Object.keys(preloads).length === 0) return
      server.hooks.hook("render:html", (parts) => insertFontPreloads(parts.head, preloads))
    }),
  ],
})
