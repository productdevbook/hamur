import { afterEach, beforeEach, expect, test } from "bun:test"
import { holdChunks } from "./chunk.ts"
import { chainData, chainHeads, redirectHold, type ChainDataOptions } from "./client-loader.ts"
import type { LoaderModule } from "./loader.ts"
import { redirect } from "./redirect.ts"
import type { LazyRoute } from "./routes.ts"

beforeEach(() => holdChunks(true))
afterEach(() => holdChunks(false))

const context = (): ChainDataOptions["context"] =>
  ({
    params: {},
    query: {},
    search: "",
    url: new URL("http://localhost/docs"),
    fetch: () => Promise.reject(new Error("no fetch")),
    signal: new AbortController().signal,
  }) as unknown as ChainDataOptions["context"]

function docsRoute(): { record: LazyRoute; imports: () => number } {
  let imports = 0
  const module: LoaderModule = {
    load: () => ({ title: "Docs" }),
    head: ({ data }) => ({ title: (data as { title: string }).title }),
  }
  const record: LazyRoute = {
    name: "docs",
    path: "/docs",
    children: [],
    component: async () => ({ default: "docs" }),
    hasLoader: true,
    sharedLoader: async () => (imports++, module),
  }
  return { record, imports: () => imports }
}

test("chainHeads imports a load file once across two navigations", async () => {
  const { record, imports } = docsRoute()
  for (let visit = 0; visit < 2; visit++)
    expect(await chainHeads([record], { docs: { title: "Docs" } }, context())).toEqual([{ title: "Docs" }])
  expect(imports()).toBe(1)
})

test("chainData imports a load file once across two navigations, and chainHeads after it imports nothing", async () => {
  const { record, imports } = docsRoute()
  for (let visit = 0; visit < 2; visit++) {
    const result = await chainData({
      chain: [record],
      kept: new Set(),
      held: () => undefined,
      context: context(),
      routes: [],
      baseURL: "/",
      origin: "http://localhost",
    })
    expect(result).toMatchObject({ type: "data", data: { docs: { title: "Docs" } } })
  }
  await chainHeads([record], { docs: { title: "Docs" } }, context())
  expect(imports()).toBe(1)
})

test("a { query } redirect of a load stays on the URL being loaded, or on the one a rewrite keeps in the address bar", async () => {
  const options = {
    chain: [
      {
        name: "docs",
        path: "/docs",
        children: [],
        component: async () => ({}),
        hasLoader: true,
        sharedLoader: async () => ({ load: () => redirect({ query: { page: 2 } }) }),
      },
    ] satisfies LazyRoute[],
    kept: new Set<string>(),
    held: () => undefined,
    context: { ...context(), url: new URL("http://localhost/docs?page=1") },
    routes: [],
    baseURL: "/",
    origin: "http://localhost",
  }
  expect(await chainData(options)).toEqual({ type: "redirect", to: "/docs?page=2", route: "docs" })
  const shown = new URL("http://localhost/guide?page=1")
  expect(await chainData({ ...options, shown })).toEqual({ type: "redirect", to: "/guide?page=2", route: "docs" })
})

test("a redirect a call followed names the route whose load made it, with the data of the loads above, also when the load caught it", async () => {
  const route = (name: string, load: () => unknown): LazyRoute => ({
    name,
    path: `/${name}`,
    children: [],
    component: async () => ({}),
    hasLoader: true,
    sharedLoader: async () => ({ load }),
  })
  const inner = route("inner", () => void redirectHold()!("/login"))
  const result = await chainData({
    chain: [route("outer", () => ({ title: "Outer" })), inner],
    kept: new Set<string>(),
    held: () => undefined,
    context: { ...context(), url: new URL("http://localhost/inner") },
    routes: [],
    baseURL: "/",
    origin: "http://localhost",
  })
  expect(result).toEqual({ type: "redirect", to: "/login", route: "inner", data: { outer: { title: "Outer" } } })
})
