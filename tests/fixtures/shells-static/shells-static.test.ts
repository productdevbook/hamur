import { afterAll, beforeAll, expect, test } from "bun:test"
import { readFile } from "node:fs/promises"
import { join } from "node:path"
import { buildFixture, type Fixture } from "../../utils/app.ts"
import { addCheckedHandler, refusedCheck } from "../../utils/shells.ts"

let site: Fixture

beforeAll(async () => {
  site = await buildFixture("shells-static")
}, 120_000)
afterAll(() => site?.close())

const publicFile = (path: string) => Bun.file(join(site.root, ".output/public", path))

test("a lazy read on a static shell is in the file, settled", async () => {
  const html = await publicFile("visit/index.html").text()
  expect(html).toContain('<p id="hours">Open until six</p>')
  expect(html).not.toContain("hours-fallback")
  expect(html).not.toContain("__hamur_resolve")
  expect(html.endsWith("</body></html>")).toBe(true)
  expect(await site.html("/visit")).toBe(html)
})

test.each(["getSummary", "getFetched"])(
  "a lazy read of %s, behind which is a handler with authorize, fails the build of a static shell",
  async (name) => {
    const prepare = async (root: string) => {
      await addCheckedHandler(root)
      const visit = join(root, "app/pages/visit.tsx")
      await Bun.write(visit, (await readFile(visit, "utf8")).replaceAll("getHours", name))
    }
    await expect(buildFixture("shells-static", { prepare })).rejects.toThrow(refusedCheck("/visit"))
  },
  120_000,
)

test("a static shell has no _payload.json, so a navigation to it loads the document", async () => {
  expect(await publicFile("visit/_payload.json").exists()).toBe(false)
  expect(await publicFile("_payload.json").exists()).toBe(true)
})

test("hamur.json lists a static shell as a prerendered page", async () => {
  const info = JSON.parse(await readFile(join(site.root, ".output/hamur.json"), "utf8")) as { prerendered: string[] }
  expect(info.prerendered).toContain("/visit")
})
