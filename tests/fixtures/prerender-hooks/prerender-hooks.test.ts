import { afterAll, beforeAll, expect, test } from "bun:test"
import { readFile } from "node:fs/promises"
import { join } from "node:path"
import { buildFixture, type Fixture } from "../../utils/app.ts"

let fixture: Fixture
beforeAll(async () => {
  fixture = await buildFixture("prerender-hooks")
})
afterAll(() => fixture.close())

const written = (path: string) => readFile(join(fixture.root, ".output/public", path), "utf8")

test("a prerender:page hook assigns the body that is written", async () => {
  expect(await written("about/index.html")).toContain("<h1>rewritten</h1>")
  expect(await written("index.html")).toContain("<h1>home</h1>")
})

test("page.prerenderRoutes queues a path that no link or route list names (a dynamic route)", async () => {
  expect(await written("more/a/index.html")).toContain("<h1>more</h1>")
})

test("prerender:done gets path, status and file of every written page", () => {
  const pages = (globalThis as Record<string, unknown>).__prerenderHooksDone as {
    path: string
    status: number
    file: string
  }[]
  expect(pages).toEqual([
    { path: "/", status: 200, file: "index.html" },
    { path: "/about", status: 200, file: "about/index.html" },
    { path: "/more/a", status: 200, file: "more/a/index.html" },
  ])
})

test("emitPublicAsset in prerender:page and prerender:done writes into the static output", async () => {
  expect(await written("emitted/about.txt")).toBe("/about")
  expect(await written("emitted/more/a.txt")).toBe("/more/a")
  expect(await written("emitted/count.txt")).toBe("3")
})
