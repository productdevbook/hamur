import type { ResolvedRoute } from "hamur/adapter"
import { siteConfigOf, type AppContext, type HeadEntry, type HeadInput } from "hamur/app"
import type { I18nRuntime, HamurLocale } from "../types.ts"
import { configOf, copyMissing, readsRequestLocale, routeBaseName } from "./locale.ts"

const entries = new WeakMap<object, HeadEntry>()

/**
 * The one i18n head entry of `app`, written on the first call and patched after; under `no_prefix` the locale is
 * `i18n.locale` and no alternate is written; with domains the locale is `i18n.locale` and each link's origin is its locale's domain.
 * An error page gets no hreflang and no canonical link.
 */
export function applyLocaleHead(app: AppContext, route: ResolvedRoute, error = false): void {
  const i18n = (app as AppContext & { i18n: I18nRuntime }).i18n
  const config = configOf(i18n)
  const single = config.strategy === "no_prefix"
  const { domains } = config
  const locale = readsRequestLocale(i18n) ? i18n.locale : i18n.localeOf(route.path)
  const base = route.name ? routeBaseName(route.name) : undefined
  const present = i18n.locales.filter((other) => base === undefined || !copyMissing(i18n, base, other.code))
  const alternates = single ? [] : present.filter((other) => other.code !== locale.code)
  const head: HeadInput = {
    htmlAttrs: { lang: locale.language, dir: locale.dir },
    meta: [
      { property: "og:locale", content: locale.language.replaceAll("-", "_") },
      ...alternates.map((other) => ({ property: "og:locale:alternate", content: other.language.replaceAll("-", "_") })),
    ],
  }
  const origin = siteConfigOf(app).url
  if (!error && (origin !== undefined || domains)) {
    const prefix = (app.config.runtimeApp?.baseURL ?? config.baseURL ?? "/").replace(/\/$/, "")
    const bare = { ...route, query: {}, hash: "" }
    const href = (code: HamurLocale) => {
      const path = i18n.switchLocalePath(bare, code)
      return path.startsWith("/") ? (domains?.[code] ?? origin) + prefix + path : path
    }
    const hreflang = single
      ? []
      : [
          ...present.map((other) => ({
            key: `hreflang:${other.language}`,
            rel: "alternate",
            hreflang: other.language,
            href: href(other.code),
          })),
          { key: "hreflang:x-default", rel: "alternate", hreflang: "x-default", href: href(i18n.defaultLocale.code) },
        ]
    head.link = [...hreflang, { rel: "canonical", href: href(locale.code) }]
  }
  const entry = entries.get(app)
  if (entry) entry.patch(head)
  else entries.set(app, app.head.push(head))
}

/** Browser only: writes the stacked entries to the document once the new page has rendered; the adapters apply only from `useHead`. */
export function commitLocaleHead(app: AppContext): void {
  if (typeof document !== "undefined") app.head.apply()
}
