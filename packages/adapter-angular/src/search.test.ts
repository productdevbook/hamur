import { describe, expect, test } from "bun:test"
import type { EnvironmentInjector } from "@angular/core"
import { createAppContext, createHead, createState as createAppState } from "hamur/adapter"
import type { ResolvedRoute } from "hamur/adapter"
import { withBase } from "hamur/app"
import type { AppContext } from "hamur/app"
import { compileStep, linkStep } from "./compile.ts"
import { resolve } from "node:path"

const OWN = /[\\/]adapter-angular[\\/]src[\\/](?!.*\.(?:test|d)\.ts$).+\.ts$/
const ANGULAR = /[\\/]@angular[\\/](?!compiler)[^\\/]+[\\/]fesm2022[\\/].+\.mjs$/
const ROOT = resolve(import.meta.dir, "../test")
const build = { target: "server", dev: false, hmr: false, rootDir: ROOT, buildDir: resolve(ROOT, ".hamur") } as const
const compile = compileStep(build)
const link = linkStep(build)

Bun.plugin({
  name: "hamur-angular-search-test",
  setup(builder) {
    builder.onLoad({ filter: OWN }, async ({ path }) => {
      const code = await Bun.file(path).text()
      const out = await compile.transform(code, { id: path, loader: "ts", target: "server", dev: false })
      return out && typeof out === "object" ? { contents: out.code, loader: "js" } : { contents: code, loader: "ts" }
    })
    builder.onLoad({ filter: ANGULAR }, async ({ path }) => {
      const code = await Bun.file(path).text()
      const out = await link.transform(code, { id: path, loader: "js", target: "server", dev: false })
      return { contents: typeof out === "string" ? out : code, loader: "js" }
    })
  },
})

const { Injector, runInInjectionContext } = await import("@angular/core")
const { createState, hamurProviders } = await import("./context.ts")
const { injectSearch } = await import("./routing.ts")

const calls: unknown[] = []
const navigator = {
  currentRoute: { path: "/posts", search: { page: 2, tab: "a" }, hash: "" },
  replace: async (to: string) => void calls.push(["replace", to]),
  navigate: async (to: string) => void calls.push(["navigate", to]),
}

const route = (search: Record<string, unknown>): ResolvedRoute => ({
  name: "posts",
  path: "/posts",
  fullPath: "/posts",
  params: {},
  query: {},
  search,
  hash: "",
  meta: {},
  matched: [],
})

function setup(search: Record<string, unknown>) {
  const app: AppContext = createAppContext({
    state: createAppState(),
    config: { public: {} } as AppContext["config"],
    head: createHead(),
  })
  const source = {
    app,
    tree: { components: [] },
    payload: {},
    baseURL: "/",
    href: (to: unknown) => withBase(to as string, "/"),
  }
  const state = createState({ ...source, route: route(search), navigator })
  const injector = Injector.create({ providers: hamurProviders(app, state, () => {}) }) as EnvironmentInjector
  return {
    write: (next: Record<string, unknown>) => state.write({ ...source, route: route(next) }),
    run: <T>(fn: () => T) => runInInjectionContext(injector, fn),
  }
}

describe("injectSearch", () => {
  test("the selection changes only when the selected value does", () => {
    const { run, write } = setup({ page: 1 })
    const page = run(() => injectSearch((search) => (search as unknown as { page: number }).page))
    const whole = run(() => injectSearch())
    expect(page.value()).toBe(1)
    const first = whole.value()
    write({ page: 1 })
    expect(whole.value()).toBe(first)
    write({ page: 2, tab: "a" })
    expect(page.value()).toBe(2)
    expect(whole.value()).not.toBe(first)
  })

  test("set writes through the router: replace by default, a new entry with replace: false", async () => {
    const { run } = setup({ page: 1 })
    const search = run(() => injectSearch())
    await search.set({ page: 1 } as never)
    await search.set(((prev: Record<string, unknown>) => ({ ...prev, page: 3 })) as never, { replace: false })
    expect(calls).toEqual([
      ["replace", "/posts?page=1"],
      ["navigate", "/posts?page=3&tab=a"],
    ])
  })

  test("outside a Hamur app it throws", () => {
    const bare = Injector.create({ providers: [] })
    expect(() => runInInjectionContext(bare, () => injectSearch())).toThrow(
      "HAMUR_E4610 injectSearch() must be called inside a Hamur app",
    )
  })
})
