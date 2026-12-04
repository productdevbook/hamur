import { afterAll, beforeAll, expect, test } from "bun:test"
import { readFile } from "node:fs/promises"
import { join } from "node:path"
import { buildFixture, type Fixture } from "../../utils/app.ts"

const counter = globalThis as { __prerenderReactNavRuns?: number }
let fixture: Fixture
let runs = 0

beforeAll(async () => {
  counter.__prerenderReactNavRuns = 0
  fixture = await buildFixture("prerender-react")
  runs = counter.__prerenderReactNavRuns
})
afterAll(() => fixture.close())

const written = (path: string) => readFile(join(fixture.root, ".output/public", path), "utf8")

test("a page calling prerenderRoutes queues a path no seed or link names, with crawl off", async () => {
  expect(await written("hidden/index.html")).toContain("<h1>Hidden page</h1>")
})

test("50 pages using useFetch on one URL run the API handler once", async () => {
  expect(await written("p/49/index.html")).toContain('data-nav="home,docs"')
  expect(runs).toBe(1)
})

test("sharedData: false runs the handler for each page", async () => {
  counter.__prerenderReactNavRuns = 0
  const other = await buildFixture("prerender-react", {
    config: {
      prerender: {
        crawl: false,
        sharedData: false,
        routes: ["/", ...Array.from({ length: 50 }, (_, index) => `/p/${index}`)],
      },
    },
  })
  try {
    expect(counter.__prerenderReactNavRuns).toBe(50)
  } finally {
    await other.close()
  }
})
