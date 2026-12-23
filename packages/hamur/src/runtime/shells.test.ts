import { expect, test } from "bun:test"
import { createAsyncData } from "../app/async-data.ts"
import { heldPromise, isHeld, settledOf } from "../shared/deferred.ts"
import type { ShellBuild } from "../shared/prerender.ts"
import { shellKey, shellsFrom } from "../shared/shells.ts"
import { deferValues } from "./deferred.ts"
import { limitSettled, serverIslandHole } from "./shells.ts"

test("a held promise never settles, and no other value is held", async () => {
  const held = heldPromise()
  expect(await Promise.race([held, new Promise((resolve) => setTimeout(() => resolve("still pending"), 20))])).toBe(
    "still pending",
  )
  expect(settledOf(held)).toBeUndefined()
  expect(isHeld(held)).toBe(true)
  expect(isHeld(Promise.resolve(2))).toBe(false)
  expect(isHeld(undefined)).toBe(false)
})

test("the promise deferValues puts in the payload for a held value is held too", () => {
  const data: Record<string, unknown> = { page: { greeting: heldPromise(), title: "Lamp" } }
  const deferred = deferValues(data, { timeout: 10_000, mask: (error) => error, signal: new AbortController().signal })
  const greeting = (data.page as Record<string, unknown>).greeting
  expect(isHeld(greeting)).toBe(true)
  deferred?.stop()
})

test("limitSettled fails a shell build whose useAsyncData awaits a held value, naming the key", async () => {
  const store = createAsyncData({ ssr: true })
  const building: ShellBuild = {}
  limitSettled(store, building, 30)
  store.fetch("quick", async () => 1)
  store.fetch("greeting", () => heldPromise())
  const message =
    'useAsyncData "greeting" did not settle within app.streamTimeout (30 ms) while the shell rendered; the shell holds the lazy reads, and a handler that awaits one never settles'
  await expect(store.settled()).rejects.toThrow(message)
  expect(building.refused).toBe(message)
  const settles = createAsyncData({ ssr: true })
  limitSettled(settles, {}, 30)
  settles.fetch("quick", async () => 1)
  expect(await settles.settled()).toBeUndefined()
})

test("a server island hole is a template named by the element's uid", () => {
  expect(serverIslandHole("User", "s0", "<p>Ada</p>")).toBe(
    '<template data-hamur-island="s0" name="User"><p>Ada</p></template>',
  )
  expect(serverIslandHole("A&B", 's"1', "")).toBe('<template data-hamur-island="s&quot;1" name="A&amp;B"></template>')
})

test("the shells table reads the placeholder as empty, and a path's key has no trailing slash", () => {
  expect(shellsFrom("__HAMUR_SHELLS__")).toEqual({})
  const table = { "/product": { html: "<!DOCTYPE html>", end: "</body></html>", holes: [] } }
  expect(shellsFrom(JSON.stringify(table))).toEqual(table)
  expect(shellKey("/product/")).toBe("/product")
  expect(shellKey("/")).toBe("/")
})
