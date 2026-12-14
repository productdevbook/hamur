import { afterEach, expect, test } from "bun:test"
import { skipUnchangedModules } from "./hot-updates.ts"

const key = Symbol.for("bun:hmr")
const scope = globalThis as unknown as Record<symbol, unknown>
const saved = scope[key]
afterEach(() => {
  scope[key] = saved
})

const code = (text: string) => Object.assign(() => undefined, { toString: () => text })
const module = (text: string) => [[], ["label"], [], code(text), false]

const label = "(hmr) => {\n    var page = globalThis;\n    page.runs++;\n    hmr.exports = { label: 'one' };\n  }"
const bundle = `{\n  "utils/label.ts": [ [], [\n    "label",\n  ], [], ${label.replace(/\bpage\b/g, "page2")}, false],\n  "pages/counter.vue": [ [], [], [], () => 1, false],\n}`

function start(text: Promise<string>) {
  const seen: string[][] = []
  scope[key] = (modules: Record<string, unknown>) => void seen.push(Object.keys(modules))
  const hook = skipUnchangedModules(text)
  const update = (modules: Record<string, unknown>) => (scope[key] as (m: Record<string, unknown>) => void)(modules)
  return { seen, update, hook }
}

test("a module with the code the page has is left out of the first update, and an edited one is not", async () => {
  const run = start(Promise.resolve(bundle))
  await Bun.sleep(0)
  run.update({ "pages/counter.vue": module("() => 2"), "utils/label.ts": module(label) })
  run.update({ "utils/label.ts": module(label.replace("one", "two")) })
  expect(run.seen).toEqual([["pages/counter.vue"], ["utils/label.ts"]])
})

test("a module an update changed is passed on when it changes again or goes back, and left out when sent the same", async () => {
  const run = start(Promise.resolve(bundle))
  await Bun.sleep(0)
  run.update({ "utils/label.ts": module(label.replace("one", "two")) })
  run.update({ "utils/label.ts": module(label.replace("one", "two")) })
  run.update({ "utils/label.ts": module(label) })
  expect(run.seen).toEqual([["utils/label.ts"], [], ["utils/label.ts"]])
})

test("every module is passed on until the bundle is read, and when it cannot be", async () => {
  const early = start(new Promise(() => {}))
  early.update({ "utils/label.ts": module(label) })
  expect(early.seen).toEqual([["utils/label.ts"]])
  early.hook.stop()

  const failed = start(Promise.reject(new Error("offline")))
  await Bun.sleep(0)
  failed.update({ "utils/label.ts": module(label) })
  expect(failed.seen).toEqual([["utils/label.ts"]])
})

test("a module the bundle does not have, and one that is not a module array, are passed on", async () => {
  const run = start(Promise.resolve(bundle))
  await Bun.sleep(0)
  run.update({ "utils/other.ts": module(label), "utils/raw.ts": true })
  expect(run.seen).toEqual([["utils/other.ts", "utils/raw.ts"]])
})
