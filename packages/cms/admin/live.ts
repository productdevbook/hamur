import type { DraftPage } from "hamur/adapter"
import { livePage } from "./live-page.ts"

const DRAFT_PAGE = Symbol.for("hamur.draftPage")
/** How long the page's app has to start after the page is loaded, and how often it is looked for. */
const APP_WAIT = 3000
const APP_STEP = 50

const page = () => (globalThis as Record<symbol, unknown>)[DRAFT_PAGE] as DraftPage | undefined

if (window.parent !== window) {
  const hasApp = () => [...document.scripts].some((one) => one.type === "module" && one.src !== import.meta.url)
  const start = (left: number) => {
    const isStarting = page() ? page()!.app.asyncData.hydrating : hasApp()
    if (isStarting && left > 0) setTimeout(() => start(left - APP_STEP), APP_STEP)
    else livePage({ view: window, admin: window.parent, page, reload: () => location.reload() })
  }
  if (document.readyState === "complete") start(APP_WAIT)
  else addEventListener("load", () => start(APP_WAIT), { once: true })
}
