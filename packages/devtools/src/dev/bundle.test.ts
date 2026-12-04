import { expect, test } from "bun:test"
import { join } from "node:path"
import { createPanelBundle } from "./bundle.ts"

const ENTRY = join(import.meta.dir, "../panel/index.ts")

test("the panel builds into panel.js in memory, and an edit of one of its inputs drops the build", async () => {
  const bundle = createPanelBundle(ENTRY)
  const first = await bundle.build()
  if ("error" in first) throw new Error(first.error)
  expect([...first.files.keys()]).toContain("panel.js")
  expect(await first.files.get("panel.js")!.text()).toContain("hamur:devtools")
  expect(await bundle.build()).toBe(first)
  expect(bundle.drop(join(import.meta.dir, "../client.ts"))).toBe(false)
  expect(bundle.drop(join(import.meta.dir, "../panel/settings.ts"))).toBe(true)
  expect(await bundle.build()).not.toBe(first)
})
