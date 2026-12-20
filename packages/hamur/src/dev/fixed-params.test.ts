import { expect, test } from "bun:test"
import { diagnostic } from "../shared/diagnostics/index.ts"
import type { EntriesAsk } from "../shared/prerender.ts"
import { createDevFixedParams, type DevEntriesRoute } from "./fixed-params.ts"

const SLUG: DevEntriesRoute = {
  name: "blog-slug",
  names: ["slug"],
  file: "app/pages/blog/[slug].load.ts",
  fixed: true,
}

test("each read of a dynamicParams = false page runs its entries, in either form, and gives the rows of its params", async () => {
  let listed: unknown = [{ slug: "a", tab: "x" }, { params: { slug: "b" }, cacheKey: "1" }, {}]
  const fixed = createDevFixedParams([SLUG], "/", "/_hamur/", async () => ({ entries: listed }))
  expect(await fixed.source("blog-slug")).toEqual({ names: ["slug"], sets: [["a"], ["b"], [null]] })
  listed = [{ slug: "c" }]
  expect(await fixed.source("blog-slug")).toEqual({ names: ["slug"], sets: [["c"]] })
  expect(await fixed.source("about")).toBeUndefined()
})

test("a nested page's entries run once per parent set, and a page that is not fixed lists nothing", async () => {
  const asked: EntriesAsk[] = []
  const fixed = createDevFixedParams(
    [
      { name: "shop", names: ["shop"], file: "app/pages/[shop].load.ts" },
      {
        name: "shop-item",
        names: ["shop", "item"],
        file: "app/pages/[shop]/[item].load.ts",
        fixed: true,
        above: "shop",
      },
    ],
    "/",
    "/_hamur/",
    async (ask) => {
      asked.push(ask)
      return ask.parent
        ? { entries: [{ item: `${String(ask.parent.shop)}1` }] }
        : { entries: [{ shop: "x" }, { shop: "y" }, { shop: "x", tab: "2" }] }
    },
  )
  expect(await fixed.source("shop-item")).toEqual({
    names: ["shop", "item"],
    sets: [
      ["x", "x1"],
      ["y", "y1"],
    ],
  })
  expect(asked).toEqual([
    { route: "shop" },
    { route: "shop-item", parent: { shop: "x" } },
    { route: "shop-item", parent: { shop: "y" } },
  ])
  expect(await fixed.source("shop")).toBeUndefined()
})

test("entries that throw or return no array of params fail as in the build", async () => {
  const failing = (answer: unknown) =>
    createDevFixedParams([SLUG], "/", "/_hamur/", async () => answer).source("blog-slug")
  await expect(failing({ threw: "no database" })).rejects.toThrow(
    diagnostic("HAMUR_E1397", { route: SLUG.file, threw: "no database" }),
  )
  await expect(failing({ entries: { slug: "a" } })).rejects.toThrow(
    diagnostic("HAMUR_E1398", { route: SLUG.file, got: "object" }),
  )
  await expect(failing({ entries: ["a"] })).rejects.toThrow(
    diagnostic("HAMUR_E1398", { route: SLUG.file, got: "string in the array" }),
  )
})

test("the params file is asked below the base and buildAssetsDir, for a fixed page only", () => {
  const fixed = createDevFixedParams(
    [SLUG, { name: "open", names: ["slug"], file: "app/pages/open/[slug].load.ts" }],
    "/app/",
    "/assets/",
    async () => ({}),
  )
  expect(fixed.asked("http://localhost/app/assets/params/dev/blog-slug.json?x=1")).toBe("blog-slug")
  expect(fixed.asked("http://localhost/app/assets/params/dev/open.json")).toBeUndefined()
  expect(fixed.asked("http://localhost/assets/params/dev/blog-slug.json")).toBeUndefined()
})
