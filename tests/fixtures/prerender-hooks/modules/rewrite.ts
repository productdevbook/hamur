import { defineModule, emitPublicAsset } from "hamur/kit"
import type { PrerenderedPage } from "hamur/kit"

export const DONE = "__prerenderHooksDone"

export default defineModule({
  meta: { name: "rewrite" },
  setup(_options, hamur) {
    hamur.hooks.hook("prerender:page", (page) => {
      if (typeof page.body !== "string") return
      if (page.path === "/about") page.body = page.body.replace("<h1>about</h1>", "<h1>rewritten</h1>")
      if (page.path === "/") page.prerenderRoutes("/more/a")
      emitPublicAsset(`/emitted${page.path === "/" ? "/index" : page.path}.txt`, page.path)
    })
    hamur.hooks.hook("prerender:done", (pages: PrerenderedPage[]) => {
      ;(globalThis as Record<string, unknown>)[DONE] = pages
      emitPublicAsset("/emitted/count.txt", String(pages.length))
    })
  },
})
