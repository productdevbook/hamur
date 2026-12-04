import type { AppContext } from "hamur/app"
import { localizeRoutes } from "../../build/routes.ts"
import { resolveOptions } from "../../options.ts"
import { createI18nRuntime, forApp } from "../../runtime/locale.ts"
import { messageStore, type Catalog } from "../../runtime/messages.ts"

const options = resolveOptions({
  locales: ["en", { code: "fr", language: "fr-FR" }, { code: "ar", language: "ar-EG" }],
  defaultLocale: "en",
  pages: { about: { fr: "/a-propos", ar: "/hawl" } },
})
const { table } = localizeRoutes(
  [
    { name: "index", path: "/", file: "index.tsx", children: [] },
    { name: "about", path: "/about", file: "about.tsx", children: [] },
  ],
  options,
)

export const i18n = createI18nRuntime({
  ...table,
  locales: options.locales,
  defaultLocale: "en",
  strategy: options.strategy,
  cookie: "hamur_locale",
})

const single = resolveOptions({
  locales: ["en", { code: "fr", language: "fr-FR" }, { code: "ar", language: "ar-EG" }],
  defaultLocale: "en",
  strategy: "no_prefix",
})
const singleTable = localizeRoutes(
  [
    { name: "index", path: "/", file: "index.tsx", children: [] },
    { name: "about", path: "/about", file: "about.tsx", children: [] },
  ],
  single,
).table

/** The `app.i18n` of a `no_prefix` app that starts in English; `refresh` is what the navigator's `refresh()` does. */
export function noPrefixI18n(refresh: () => Promise<void>) {
  const base = createI18nRuntime({
    ...singleTable,
    locales: single.locales,
    defaultLocale: "en",
    strategy: "no_prefix",
    cookie: false,
  })
  const app = { modulePayload: {}, config: {}, hooks: { hook: () => {} } } as unknown as AppContext
  return forApp(base, app, false, { path: "/about", refresh })
}

const catalog = (hello: string): Catalog => ({
  "home.hello": (args) => `${hello} ${String(args.name)}`,
  "home.bold": (args) => ["Hello ", { tag: "b", children: [String(args.name)] }, "!"],
})
messageStore.install({
  en: async () => ({ default: catalog("Hello") }),
  fr: async () => ({ default: catalog("Bonjour") }),
  ar: async () => ({ default: catalog("Marhaba") }),
})
await messageStore.loadAll()

export interface TestRoute {
  name: string | null
  path: string
  fullPath: string
  params: Record<string, string>
  query: Record<string, string>
  hash: string
  meta: Record<string, unknown>
  matched: never[]
}

export const routeAt = (path: string, name: string | null): TestRoute => ({
  name,
  path,
  fullPath: path,
  params: {},
  query: {},
  hash: "",
  meta: {},
  matched: [],
})

export const routes = {
  fr: routeAt("/fr", "index___fr"),
  home: routeAt("/", "index___en"),
  about: routeAt("/about", "about"),
  frAbout: routeAt("/fr/a-propos", "about___fr"),
  arAbout: routeAt("/ar/hawl", "about___ar"),
  frNope: routeAt("/fr/nope", null),
}

export const summary = (parts: {
  hello: string
  code: string
  language: string
  dir: string
  locales: number
  about: string
  arabic: string
}) => [parts.hello, parts.code, parts.language, parts.dir, parts.locales, parts.about, parts.arabic].join("|")
