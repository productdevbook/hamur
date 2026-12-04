import { definePlugin } from "hamur/app"
import { onAfterNavigate, onBeforeNavigate, onNavigate } from "@hamur/adapter-html"
import type { Navigation } from "@hamur/adapter-html"

const log = (kind: string) => (navigation: Navigation) => {
  const target = window as { __navLog?: string[]; __navCancel?: boolean }
  ;(target.__navLog ??= []).push(`${kind}:${navigation.type}`)
  if (kind === "before" && target.__navCancel) navigation.cancel()
}

export default definePlugin((app) => {
  app.hooks.hookOnce("app:mounted", () => {
    if (!location.pathname.startsWith("/navhooks")) return
    onBeforeNavigate(log("before"))
    onNavigate(log("navigate"))
    onAfterNavigate(log("after"))
  })
})
