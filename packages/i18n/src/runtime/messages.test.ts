import { expect, test } from "bun:test"
import { createMessageStore } from "./messages.ts"

const chunk = (messages: Record<string, string>, counted: string[], name: string) => async () => {
  counted.push(name)
  return { default: messages }
}

test("loadRoute loads the shared chunk and the route's chunk of a locale once, and merges them", async () => {
  const counted: string[] = []
  const store = createMessageStore()
  store.install(
    {},
    {},
    {
      fr: {
        _shared: chunk({ nav: "Menu" }, counted, "_shared"),
        about: chunk({ about: "A propos" }, counted, "about"),
        index: chunk({ home: "Accueil" }, counted, "index"),
      },
    },
  )
  await store.loadRoute("fr", "index")
  expect(store.get("fr")).toEqual({ nav: "Menu", home: "Accueil" })
  await store.loadRoute("fr", "about")
  await store.loadRoute("fr", "about")
  await store.loadRoute("fr", "index")
  expect(store.get("fr")).toEqual({ nav: "Menu", home: "Accueil", about: "A propos" })
  expect(counted).toEqual(["_shared", "index", "about"])
})

test("a route without a chunk, or none, loads the shared chunk only", async () => {
  const counted: string[] = []
  const store = createMessageStore()
  store.install(
    {},
    {},
    { fr: { _shared: chunk({ nav: "Menu" }, counted, "_shared"), about: chunk({}, counted, "about") } },
  )
  await store.loadRoute("fr", "missing")
  await store.loadRoute("fr", undefined)
  expect(store.get("fr")).toEqual({ nav: "Menu" })
  expect(counted).toEqual(["_shared"])
})

test("without route loaders loadRoute loads the whole catalog of the locale", async () => {
  const store = createMessageStore()
  store.install({ fr: async () => ({ default: { a: "A", b: "B" } }) })
  await store.loadRoute("fr", "about")
  expect(store.get("fr")).toEqual({ a: "A", b: "B" })
})

test("chunksOf lists the shared and route chunks of a split table, and the one chunk of a whole one", () => {
  const store = createMessageStore()
  store.install({}, { fr: { _shared: "/s.js", about: "/a.js" }, en: "/en.js" })
  expect(store.chunksOf("fr", "about")).toEqual(["/s.js", "/a.js"])
  expect(store.chunksOf("fr", "other")).toEqual(["/s.js"])
  expect(store.chunksOf("en", "about")).toEqual(["/en.js"])
  expect(store.chunksOf("de", "about")).toEqual([])
})

test("an island page loads its locale's islands chunk once, never the whole catalog or the shared chunk", async () => {
  const counted: string[] = []
  const store = createMessageStore()
  store.install(
    { fr: chunk({ home: "Accueil", island: "Ile" }, counted, "whole") },
    {},
    {},
    { pages: ["shop"], loaders: { fr: chunk({ island: "Ile" }, counted, "_islands") }, chunks: {} },
  )
  await store.loadRoute("fr", "shop")
  await store.loadRoute("fr", "shop")
  expect(store.get("fr")).toEqual({ island: "Ile" })
  expect(counted).toEqual(["_islands"])
  await store.loadRoute("fr", "about")
  expect(counted).toEqual(["_islands", "whole"])
})

test("under split routes an island page loads its islands chunk in place of the shared and route chunks, and chunksOf names only it", async () => {
  const counted: string[] = []
  const store = createMessageStore()
  store.install(
    {},
    { fr: { _shared: "/s.js", shop: "/shop.js" } },
    { fr: { _shared: chunk({ nav: "Menu" }, counted, "_shared"), shop: chunk({ page: "Page" }, counted, "shop") } },
    { pages: ["shop"], loaders: { fr: chunk({ island: "Ile" }, counted, "_islands") }, chunks: { fr: "/i.js" } },
  )
  await store.loadRoute("fr", "shop")
  expect(store.get("fr")).toEqual({ island: "Ile" })
  expect(counted).toEqual(["_islands"])
  expect(store.chunksOf("fr", "shop")).toEqual(["/i.js"])
  expect(store.chunksOf("fr", "about")).toEqual(["/s.js"])
})
