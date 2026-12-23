import { expect, test } from "bun:test"
import { diagnostic } from "../shared/diagnostics/index.ts"
import type { EntriesAsk } from "../shared/prerender.ts"
import { createDevFixedParams, type DevEntriesRoute } from "./fixed-params.ts"

const SLUG: DevEntriesRoute = {
  name: "blog-slug",
  path: "/blog/:slug",
  readNames: ["tab"],
  file: "app/pages/blog/[slug].ts",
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
      { name: "shop", path: "/:shop", readNames: ["tab"], file: "app/pages/[shop].ts" },
      {
        name: "shop-item",
        path: "/:shop/:item",
        file: "app/pages/[shop]/[item].ts",
        readNames: [],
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
      { name: "shop", path: "/:shop", readNames: [], file: "app/pages/[shop].ts" },
      {
        name: "item",
        path: "/:shop/:item?",
        readNames: [],
        file: "app/pages/[shop]/[[item]].ts",
        fixed: true,
        above: "shop",
      },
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
    [SLUG, { name: "open", path: "/open/:slug", readNames: [], file: "app/pages/open/[slug].ts" }],
    "/app/",
    "/assets/",
    async () => ({}),
  )
  expect(fixed.asked("http://localhost/app/assets/params/dev/blog-slug.json?x=1")).toBe("blog-slug")
  expect(fixed.asked("http://localhost/app/assets/params/dev/open.json")).toBeUndefined()
  expect(fixed.asked("http://localhost/assets/params/dev/blog-slug.json")).toBeUndefined()
})

test("the list a page file holds is read without asking the app, with the queries its reads take", async () => {
  const route: DevEntriesRoute = {
    name: "item",
    path: "/items/:id",
    file: "app/pages/items/[id].ts",
    readNames: ["page"],
    list: [{ id: "a" }, { id: "a", page: "2" }, { id: "b" }],
    fixed: true,
  }
  const never = async () => {
    throw new Error("asked")
  }
  expect(await createDevFixedParams([route], "/", "/_hamur/", never).source("item")).toEqual({
    names: ["id"],
    sets: [["a"], ["b"]],
  })
  const unread = createDevFixedParams([{ ...route, readNames: [] }], "/", "/_hamur/", never)
  await expect(unread.source("item")).rejects.toThrow(
    diagnostic(
      "HAMUR_E1407",
      'entries of app/pages/items/[id].ts lists the query "page", but no read of the page or its layout takes searchParam("page"), so the browser would never look for that file',
    ),
  )
})

test("the param sets of a page an access rule may cover have no address, and the server still reads them", async () => {
  const open: DevEntriesRoute = {
    name: "item",
    path: "/:id",
    file: "app/pages/[id].ts",
    list: [{ id: "a" }],
    readNames: [],
    fixed: true,
  }
  const url = "http://localhost/_hamur/params/dev/item.json"
  expect(createDevFixedParams([open], "/", "/_hamur/", async () => ({})).asked(url)).toBe("item")
  const guarded = createDevFixedParams([{ ...open, guarded: true }], "/", "/_hamur/", async () => ({}))
  expect(guarded.asked(url)).toBeUndefined()
  expect(await guarded.source("item")).toEqual({ names: ["id"], sets: [["a"]] })
})
