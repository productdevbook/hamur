import { afterAll, expect, test } from "bun:test"
import { mkdtemp, rm } from "node:fs/promises"
import { tmpdir } from "node:os"
import { join } from "node:path"
import type { AppContext } from "../app/app.ts"
import type { GetCachedData } from "./api.ts"
import * as built from "./async-data.ts"

const dir = await mkdtemp(join(tmpdir(), "hamur-ask-cached-"))
afterAll(() => rm(dir, { recursive: true, force: true }))
const output = await Bun.build({
  entrypoints: [join(import.meta.dir, "async-data.ts")],
  outdir: dir,
  define: { "import.meta.dev": "true" },
})
const dev = (await import(output.outputs[0]!.path)) as typeof built

const appOf = () => ({ head: { title: "page" }, asyncData: { page: undefined } }) as unknown as AppContext
const readsHead: GetCachedData<unknown> = (_, app) => (app as AppContext).head

test("under hamur dev a getCachedData that reads the head throws what to use, and the app keeps its head", () => {
  const app = appOf()
  const { head } = app
  expect(() => dev.askCached(app, "a", readsHead, "initial")).toThrow("set the head with useHead() in the component")
  expect(app.head).toBe(head)
  expect(Object.keys(app)).toEqual(["head", "asyncData"])
})

test("getCachedData gets the app itself, the key and the cause", () => {
  for (const { askCached } of [dev, built]) {
    const app = appOf()
    expect(askCached(app, "a", (key, given, { cause }) => [key, given === app, cause], "watch")).toEqual([
      "a",
      true,
      "watch",
    ])
  }
})
