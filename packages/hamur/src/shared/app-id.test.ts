import { expect, test } from "bun:test"
import { applyEdits, entrySpecifier, importEdits } from "../build/chunks.ts"
import { appHistory, memoryHistory } from "../app/history.ts"
import {
  envScript,
  modulesScript,
  payloadScript,
  replaceDeferred,
  resolveScript,
  swapScript,
} from "../runtime/document.ts"
import { ANNOUNCER_ASSERTIVE_ID, ANNOUNCER_POLITE_ID, ROUTE_ANNOUNCER_ID } from "../app/announcer.ts"
import { DEVTOOLS_HOOK } from "../adapter/devtools-hook.ts"
import { HYDRATION_COUNTER } from "../adapter/hydration.ts"
import { createAppHandler, type LazyRoute } from "../runtime/handler.ts"
import {
  appGlobal,
  appRoots,
  chunkPrefix,
  defaultRootId,
  deferPartId,
  globalReference,
  graphSpecifier,
  historyField,
  islandElement,
  movedAway,
  nearestRoot,
  payloadId,
  scopedApp,
  sessionKey,
  startLocation,
} from "./app-id.ts"
import { spaLoaderElement } from "./spa-loader.ts"
import { ISLAND_ELEMENT } from "../app/island.ts"
import { HYDRATION_PANEL_ID, NOTICE_PANEL_ID, OVERLAY_ID } from "../runtime/overlay.ts"
import { DEV_PLUGINS_KEY } from "../dev/bridge.ts"
import { parse } from "./serialize.ts"

const page: LazyRoute = { name: "index", path: "/", children: [], component: async () => ({ default: "index" }) }

test("the default appId keeps every browser-side name as it was", () => {
  expect([
    payloadId(),
    defaultRootId("hamur"),
    appGlobal("_preload"),
    sessionKey("reload"),
    historyField("Key"),
    chunkPrefix(),
  ]).toEqual(["__hamur_payload", "__hamur", "__hamur_preload", "hamur:reload", "hamurKey", "#hamur-chunk/"])
  expect(scopedApp("hamur")).toBe(false)
  expect(payloadScript({ a: 1 })).toStartWith('<script type="application/json" id="__hamur_payload">')
  expect(resolveScript(0, 0, "2")).toBe('<script>(self.__hamur_resolve||=[]).push([0,0,"2"])</script>')
  expect([DEVTOOLS_HOOK, HYDRATION_COUNTER, ROUTE_ANNOUNCER_ID, ANNOUNCER_POLITE_ID, ANNOUNCER_ASSERTIVE_ID]).toEqual([
    "__hamur_devtools",
    "__hamur_hydration",
    "__hamur_announcer",
    "__hamur_announcer_polite",
    "__hamur_announcer_assertive",
  ])
})

test('appId "a" renames the payload script, the root id, the reload key, the history key fields and the globals', () => {
  expect([
    payloadId("a"),
    defaultRootId("a"),
    sessionKey("reload", "a"),
    historyField("Key", "a"),
    historyField("Index", "a"),
    appGlobal("_import", "a"),
    appGlobal("Swap", "a"),
  ]).toEqual(["__a_payload", "__a", "a:reload", "aKey", "aIndex", "__a_import", "__aSwap"])
  expect(scopedApp("a")).toBe(true)
  expect(payloadScript({ a: 1 }, undefined, undefined, undefined, undefined, "a")).toStartWith(
    '<script type="application/json" id="__a_payload">',
  )
  expect(modulesScript({ m: 1 }, undefined, undefined, undefined, "a")).toStartWith(
    '<script type="application/json" id="__a_modules">',
  )
  expect(envScript({ X: 1 }, undefined, undefined, "a")).toStartWith('<script type="application/json" id="__a_env">')
  expect(resolveScript(0, 0, "2", undefined, "a")).toBe('<script>(self.__a_resolve||=[]).push([0,0,"2"])</script>')
  expect(swapScript(1, "<p>v</p>", undefined, false, "a")).toBe(
    '<template data-hamur-defer="a-d1"><p>v</p></template><script>self.__a_swap("a-d1")</script>',
  )
  expect(replaceDeferred('<hamur-defer id="a-d1">…</hamur-defer>', 1, "<p>v</p>", "a")).toBe("<p>v</p>")
  expect([deferPartId(1), deferPartId(1, "a")]).toEqual(["hamur-d1", "a-d1"])
  expect([
    appGlobal("_devtools", "a"),
    appGlobal("_hydration", "a"),
    appGlobal("_announcer", "a"),
    appGlobal("_announcer_polite", "a"),
  ]).toEqual(["__a_devtools", "__a_hydration", "__a_announcer", "__a_announcer_polite"])
})

test('an appId with a "-" reaches its globals through a property, since it is no identifier', () => {
  expect(globalReference(appGlobal("_import", "my-app"))).toBe('globalThis["__my-app_import"]')
  expect(globalReference(appGlobal("_import", "a"))).toBe("__a_import")
  expect(resolveScript(3, 1, "x", undefined, "my-app")).toBe(
    '<script>(self["__my-app_resolve"]||=[]).push([3,1,"x"])</script>',
  )
  expect(swapScript(0, "", undefined, true, "my-app")).toMatch(
    /^<template data-hamur-defer="my-app-d0"><\/template><script>self\["__my-app_swap"\]=function\(i\)\{.*\};self\["__my-app_swap"\]\("my-app-d0"\)<\/script>$/,
  )
})

test("appId renames the chunk specifiers, the graph's specifier and the import() rewrite", () => {
  expect(entrySpecifier("a")).toBe("#a-chunk/entry")
  expect(chunkPrefix("my-app")).toBe("#my-app-chunk/")
  expect(graphSpecifier("a")).toBe("#a-chunk/graph")
  const targets = new Map([["/_hamur/lazy.js", { specifier: "#a-chunk/0000000a" }]])
  const code = `const lazy=()=>import("/_hamur/lazy.js");`
  expect(applyEdits(code, importEdits(code, targets))).toBe(`const lazy=()=>__hamur_import("#a-chunk/0000000a");`)
  expect(applyEdits(code, importEdits(code, targets, "a"))).toBe(`const lazy=()=>__a_import("#a-chunk/0000000a");`)
  expect(applyEdits(code, importEdits(code, targets, "my-app"))).toBe(
    `const lazy=()=>globalThis["__my-app_import"]("#a-chunk/0000000a");`,
  )
})

test('a handler with appId "a" writes __a_payload; the root id is the config\'s', async () => {
  const handler = createAppHandler({
    routes: [page],
    adapter: { render: async () => ({ body: "<p>home</p>" }) },
    rootId: defaultRootId("a"),
    appId: "a",
    manifest: { entry: "/a/_hamur/e.js", css: [], routes: {} },
  })
  const html = await (
    await handler.fetch(new Request("http://localhost/", { headers: { accept: "text/html" } }))
  ).text()
  expect(html).toContain('<div id="__a"><p>home</p></div>')
  expect(html).toContain('<script type="application/json" id="__a_payload">')
  expect(html).not.toContain("__hamur_payload")
  const payload = parse(html.match(/id="__a_payload">(.*?)<\/script>/)![1]!) as { path?: string }
  expect(payload.path).toBe("/?")
  const plain = createAppHandler({
    routes: [page],
    adapter: { render: async () => ({ body: "<p>home</p>" }) },
    rootId: "__hamur",
    manifest: { entry: "/_hamur/e.js", css: [], routes: {} },
  })
  const plainHtml = await (
    await plain.fetch(new Request("http://localhost/?q=1", { headers: { accept: "text/html" } }))
  ).text()
  expect(parse(plainHtml.match(/id="__hamur_payload">(.*?)<\/script>/)![1]!)).toHaveProperty("path", "/?q=1")
})

test("a location is moved away from the page the document was rendered for only after a reload or a back or forward", () => {
  const at = (path: string) => new URL(path, "http://localhost")
  expect(movedAway(at("/a"), "/", "/b?", "navigate")).toBe(false)
  expect(movedAway(at("/a"), "/", "/b?", "reload")).toBe(true)
  expect(movedAway(at("/a#x"), "/", "/a?", "reload")).toBe(false)
  expect(movedAway(at("/a?x=1"), "/", "/a?", "back_forward")).toBe(true)
  expect(movedAway(at("/a?x=1"), "/", "/a?x=1", "back_forward")).toBe(false)
  expect(movedAway(at("/a?x=1"), "/", "/a", "reload")).toBe(false)
  expect(movedAway(at("/a/"), "/", "/a", "reload")).toBe(false)
  expect(movedAway(at("/"), "/", "/a", "reload")).toBe(true)
  expect(movedAway(at("/docs/a"), "/docs/", "/a?", "reload")).toBe(false)
  expect(movedAway(at("/other"), "/docs/", "/a?", "reload")).toBe(false)
  expect(movedAway(at("/a"), "/", undefined, "reload")).toBe(false)
})

test("an app starts at the location inside its base, and at the payload's path under its base outside it", () => {
  const inside = new URL("http://localhost/b/about?x=1")
  expect(startLocation(inside, "/b/", "/")).toBe(inside)
  const outside = new URL("http://localhost/a/")
  expect(startLocation(outside, "/b/", "/about?x=1").href).toBe("http://localhost/b/about?x=1")
  expect(startLocation(outside, "/b/", "/about?").href).toBe("http://localhost/b/about")
  expect(startLocation(outside, "/b/", undefined)).toBe(outside)
  expect(startLocation(outside, "/", "/about")).toBe(outside)
})

test("under appId \"a\" the navigator's hamurKey is the entry's aKey, other fields pass through, and a pop to an entry without aKey reaches no listener", async () => {
  const memory = memoryHistory("/a/")
  memory.replace("http://localhost/a/", { bKey: "b0", bIndex: 0, hamurKey: "h0" })
  const entries = appHistory(memory, "a")
  entries.replace(entries.location, { ...(entries.state as object), hamurKey: "k0", hamurIndex: 0 })
  expect(memory.state).toEqual({ bKey: "b0", bIndex: 0, hamurKey: "h0", aKey: "k0", aIndex: 0 })
  expect(entries.state).toMatchObject({ bKey: "b0", bIndex: 0, hamurKey: "k0", hamurIndex: 0 })
  const popped: unknown[] = []
  entries.listen((state) => popped.push(state))
  memory.push("http://localhost/b/about", { bKey: "b1", bIndex: 1 })
  memory.go(-1)
  await Promise.resolve()
  memory.go(1)
  await Promise.resolve()
  expect(popped).toHaveLength(1)
  expect(popped[0]).toMatchObject({ hamurKey: "k0", hamurIndex: 0, bKey: "b0" })
  expect(appHistory(memory)).toBe(memory)
})

test("the island element, the SPA loader and the dev overlay names keep their default, and take the appId", () => {
  expect([
    ISLAND_ELEMENT,
    islandElement("a"),
    OVERLAY_ID,
    HYDRATION_PANEL_ID,
    NOTICE_PANEL_ID,
    DEV_PLUGINS_KEY,
  ]).toEqual([
    "hamur-island",
    "a-island",
    "__hamur_overlay",
    "__hamur_hydration_panel",
    "__hamur_notice",
    "__hamurDevPlugins",
  ])
  expect(spaLoaderElement("<p>…</p>", "div", {})).toBe('<div id="__hamur_loader"><p>…</p></div>')
  expect(spaLoaderElement("<p>…</p>", "div", {}, "a")).toBe('<div id="__a_loader"><p>…</p></div>')
})

test("with entries of apps a and b interleaved (a, b, a), a's go(1) from its first entry passes b's and lands on its next one", async () => {
  const memory = memoryHistory("/a/")
  const a = appHistory(memory, "a")
  const b = appHistory(memory, "b")
  const seenA: unknown[] = []
  const seenB: unknown[] = []
  a.listen((state) => seenA.push((state as { hamurKey: string }).hamurKey))
  b.listen((state) => seenB.push((state as { hamurKey: string }).hamurKey))
  a.replace(a.location, { hamurKey: "a0", hamurIndex: 0 })
  a.push("http://localhost/a/1", { hamurKey: "a1", hamurIndex: 1 })
  b.push("http://localhost/b/1", { hamurKey: "b1", hamurIndex: 0 })
  a.push("http://localhost/a/2", { hamurKey: "a2", hamurIndex: 2 })
  const settle = () => Bun.sleep(1)
  memory.go(-1)
  await settle()
  memory.go(-1)
  await settle()
  expect(memory.location).toBe("http://localhost/a/1")
  expect([seenA, seenB]).toEqual([["a1"], ["b1"]])
  a.go(1)
  await settle()
  expect(memory.location).toBe("http://localhost/a/2")
  expect(seenA).toEqual(["a1", "a2"])
  a.go(-2)
  await settle()
  expect(memory.location).toBe("http://localhost/a/")
  expect(seenA).toEqual(["a1", "a2", "a0"])
})

test("an event or a node belongs to the innermost app root around it", () => {
  const outer = {}
  const inner = {}
  const roots = appRoots()
  roots.add(outer)
  roots.add(inner)
  expect(appRoots()).toBe(roots)
  const link = {}
  expect(nearestRoot([link, inner, outer], roots)).toBe(inner)
  expect(nearestRoot([link, outer], roots)).toBe(outer)
  expect(nearestRoot([link], roots)).toBeUndefined()
})
