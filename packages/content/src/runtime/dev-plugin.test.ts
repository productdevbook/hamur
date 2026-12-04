import { expect, test } from "bun:test"
import type { AppContext } from "hamur/app"
import { holdsCollection, refreshCollections } from "./dev-plugin.ts"

test("an async-data key holds a collection when the name is one of its words", () => {
  expect(holdsCollection("blog", "blog")).toBe(true)
  expect(holdsCollection("content:blog:/hello", "blog")).toBe(true)
  expect(holdsCollection("blog-post", "blog")).toBe(true)
  expect(holdsCollection("weblog", "blog")).toBe(false)
  expect(holdsCollection("blogs", "blog")).toBe(false)
})

test("content:update re-runs the loads that queried the collection and refreshes its mounted async data", () => {
  const refreshed: string[] = []
  const loads: unknown[] = []
  const hooks: Record<string, () => Promise<void>> = Object.fromEntries(
    ["blog:/a", "docs:/b", "user"].map((key) => [key, async () => void refreshed.push(key)]),
  )
  const app = {
    asyncData: { hookedKeys: () => Object.keys(hooks), refreshHook: (key: string) => hooks[key] },
  } as unknown as AppContext
  refreshCollections(app, ["blog"], async (key) => void loads.push(key))
  expect(loads).toEqual([["content:blog"]])
  expect(refreshed).toEqual(["blog:/a"])
})
