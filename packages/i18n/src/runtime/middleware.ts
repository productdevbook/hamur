import { defineRouteMiddleware, notFound, redirect, refreshCookie } from "hamur/app"
import type { I18nRuntime } from "../types.ts"
import {
  configOf,
  contextLocale,
  domainRoute,
  readsRequestLocale,
  routeBaseName,
  routeLoadOf,
  writeLocaleCookie,
} from "./locale.ts"

export default defineRouteMiddleware(
  async (to, from, { app, event }) => {
    const { i18n } = app as typeof app & { i18n: I18nRuntime }
    const { cookie } = configOf(i18n)
    const fromRequest = readsRequestLocale(i18n)
    const code = fromRequest
      ? (event ? (contextLocale(i18n, event.context) ?? i18n.defaultLocale) : i18n.locale).code
      : i18n.localeOf(to.path).code
    const answer = domainRoute(i18n, to, code)
    if (answer === false) notFound("Page Not Found: " + to.path)
    if (typeof answer === "string")
      return redirect(answer, !event || event.method === "GET" || event.method === "HEAD" ? 301 : 308)
    const loadRoute = routeLoadOf(i18n)
    await (loadRoute ? loadRoute(code, to.name ? routeBaseName(to.name) : undefined) : i18n.load(code))
    if (event) {
      event.context.locale = code
      return
    }
    if (fromRequest || !cookie || !from || i18n.localeOf(from.path).code === code) return
    writeLocaleCookie(app, cookie, code)
    refreshCookie(cookie, { app })
  },
  { readsWait: false },
)
