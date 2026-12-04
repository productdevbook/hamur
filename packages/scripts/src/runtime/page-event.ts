import type { AppContext } from "hamur/app"
import type { ScriptPage } from "../types.ts"

/** Runs `callback` on `page:rendered`, after the new page's head is applied, so `document.title` is the new one; the returned function unregisters it. */
export function onPageRendered(app: AppContext, callback: (page: ScriptPage) => void): () => void {
  return app.hooks.hook("page:rendered", () =>
    callback({ title: document.title, path: location.pathname + location.search }),
  )
}
