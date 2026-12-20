import { expect, test } from "bun:test"
import { diagnostic } from "../shared/diagnostics/index.ts"
import type { EntriesAsk } from "../shared/prerender.ts"
import { createDevFixedParams, type DevEntriesRoute } from "./fixed-params.ts"

const SLUG: DevEntriesRoute = {
  name: "blog-slug",
  path: "/blog/:slug",
  searchKeys: ["tab"],
  file: "app/pages/blog/[slug].load.ts",
  fixed: true,
}

test("each read of a dynamicParams = false page runs its entries, in either form, and gives the rows of its params", async () => {
  let listed: unknown = [
    { slug: "a", tab: "x" },
    { params: { slug: "b" }, cacheKey: "1" },
  ]
  const fixed = createDevFixedParams([SLUG], "/", "/_hamur/", async () => ({ entries: listed }))
  expect(await fixed.source("blog-slug")).toEqual({ names: ["slug"], sets: [["a"], ["b"]] })
  listed = [{ slug: "c" }]
  expect(await fixed.source("blog-slug")).toEqual({ names: ["slug"], sets: [["c"]] })
  expect(await fixed.source("about")).toBeUndefined()
})

test("a nested page's entries run once per parent set, and a page that is not fixed lists nothing", async () => {
  const asked: EntriesAsk[] = []
  const fixed = createDevFixedParams(
    [
      { name: "shop", path: "/:shop", searchKeys: ["tab"], file: "app/pages/[shop].load.ts" },
      {
        name: "shop-item",
        path: "/:shop/:item",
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

test("a nested page's entries run one after another, as in the build", async () => {
  let running = 0
  let most = 0
  const fixed = createDevFixedParams(
    [
      { name: "shop", path: "/:shop", file: "app/pages/[shop].load.ts" },
      { name: "item", path: "/:shop/:item?", file: "app/pages/[shop]/[[item]].load.ts", fixed: true, above: "shop" },
    ],
    "/",
    "/_hamur/",
    async (ask) => {
      most = Math.max(most, ++running)
      await Promise.resolve()
      running--
      return { entries: ask.parent ? [{}] : [{ shop: "x" }, { shop: "y" }, { shop: "z" }] }
    },
  )
  expect((await fixed.source("item"))!.sets).toEqual([
    ["x", null],
    ["y", null],
    ["z", null],
  ])
  expect(most).toBe(1)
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
  await expect(failing({ entries: [{ slug: 1 }] })).rejects.toThrow(
    diagnostic("HAMUR_E1403", { route: SLUG.file, name: "slug", value: "1", array: "" }),
  )
  await expect(failing({ entries: [{}] })).rejects.toThrow(
    diagnostic("HAMUR_E1401", { route: SLUG.file, name: "slug" }),
  )
})

test("the params file is asked below the base and buildAssetsDir, for a fixed page only", () => {
  const fixed = createDevFixedParams(
    [SLUG, { name: "open", path: "/open/:slug", file: "app/pages/open/[slug].load.ts" }],
    "/app/",
    "/assets/",
    async () => ({}),
  )
  expect(fixed.asked("http://localhost/app/assets/params/dev/blog-slug.json?x=1")).toBe("blog-slug")
  expect(fixed.asked("http://localhost/app/assets/params/dev/open.json")).toBeUndefined()
  expect(fixed.asked("http://localhost/assets/params/dev/blog-slug.json")).toBeUndefined()
})
