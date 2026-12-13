import { afterAll, expect, mock, test } from "bun:test"
import { resolveLinkTarget } from "hamur/adapter"
import type { AppContext } from "hamur/app"
import { localizeRoutes } from "../build/routes.ts"
import { resolveOptions } from "../options.ts"
import { i18nLinkResolver, serverRouteMatcher } from "./link.ts"

const built: string[][] = []
const [resolverOf, matcherOf] = [i18nLinkResolver, serverRouteMatcher]
mock.module("./link.ts", () => ({
  i18nLinkResolver: resolverOf,
  serverRouteMatcher: (patterns: readonly string[]) => {
    built.push([...patterns])
    return matcherOf(patterns)
  },
}))

const options = resolveOptions({ locales: ["en", "fr"], defaultLocale: "en" })
const { table } = localizeRoutes(
  [
    { name: "index", path: "/", file: "index.tsx", children: [] },
    { name: "slug", path: "/**:slug", file: "[...slug].tsx", children: [] },
  ],
  options,
)

function provide(server: string[]) {
  mock.module("#hamur/i18n/options", () => ({
    locales: options.locales,
    defaultLocale: options.defaultLocale,
    strategy: options.strategy,
    cookie: options.detect.cookie,
    baseURL: "/",
    timeZone: options.timeZone,
    fallback: options.fallback,
    localizeLinks: true,
  }))
  mock.module("#hamur/i18n/catalog", () => ({ default: undefined }))
  mock.module("#hamur/i18n/chunks", () => ({ default: {}, islands: {} }))
  mock.module("#hamur/i18n/loaders", () => ({
    default: Object.fromEntries(options.locales.map((locale) => [locale.code, async () => ({ default: {} })])),
    routes: {},
    islands: {},
    islandPages: [],
  }))
  mock.module("#hamur/i18n/routes", () => ({
    copies: table.copies,
    routes: table.routes,
    aliases: table.aliases ?? {},
    missing: table.missing ?? {},
    domains: undefined,
    server,
  }))
}

function appContext(): AppContext {
  const hooks = new Map<string, Array<(...args: unknown[]) => unknown>>()
  return {
    modulePayload: {},
    config: { public: {}, runtimeApp: { baseURL: "/", buildAssetsDir: "/_hamur/" } },
    hooks: {
      hook: (name: string, fn: (...args: unknown[]) => unknown) =>
        void hooks.set(name, [...(hooks.get(name) ?? []), fn]),
      callHook: async (name: string, ...args: unknown[]) => {
        for (const fn of hooks.get(name) ?? []) await fn(...args)
      },
    },
  } as unknown as AppContext
}

async function request(plugin: (app: AppContext) => unknown) {
  const app = appContext()
  await plugin(app)
  return (to: string) => resolveLinkTarget(app, to, {}).to
}

async function load(version: string) {
  const specifier = `./plugin.ts?${version}`
  const module = (await import(specifier)) as { default: (app: AppContext) => unknown }
  return module.default
}

const hadLocation = Object.getOwnPropertyDescriptor(globalThis, "location")
Object.defineProperty(globalThis, "location", { value: { pathname: "/fr", search: "" }, configurable: true })
afterAll(() => {
  if (hadLocation) Object.defineProperty(globalThis, "location", hadLocation)
  else delete (globalThis as { location?: unknown }).location
})

test("the plugin builds the server route matcher once, however many requests run it", async () => {
  provide(["/auth/login"])
  built.length = 0
  const plugin = await load("once")
  const first = await request(plugin)
  const second = await request(plugin)
  expect(built).toEqual([["/auth/login"]])
  expect(first("/auth/login")).toBe("/auth/login")
  expect(second("/auth/login")).toBe("/auth/login")
  expect(second("/blog")).toBe("/fr/blog")
})

test("a module evaluated again with another route table matches that table", async () => {
  built.length = 0
  provide(["/a"])
  const before = await request(await load("dev-1"))
  provide(["/b"])
  const after = await request(await load("dev-2"))
  expect(built).toEqual([["/a"], ["/b"]])
  expect([before("/a"), before("/b")]).toEqual(["/a", "/fr/b"])
  expect([after("/a"), after("/b")]).toEqual(["/fr/a", "/b"])
})
