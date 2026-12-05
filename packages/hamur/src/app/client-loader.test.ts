import { afterEach, beforeEach, expect, test } from "bun:test"
import { holdChunks } from "./chunk.ts"
import { chainData, chainHeads, type ChainDataOptions } from "./client-loader.ts"
import type { LoaderModule } from "./loader.ts"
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
