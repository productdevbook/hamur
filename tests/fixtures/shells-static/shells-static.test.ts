import { afterAll, beforeAll, expect, test } from "bun:test"
import { readFile } from "node:fs/promises"
import { join } from "node:path"
import { functionInputHash } from "../../../packages/hamur/src/shared/function-hash.ts"
import { parse } from "../../../packages/hamur/src/shared/serialize.ts"
import { buildFixture, type Fixture } from "../../utils/app.ts"
import { addCheckedHandler, refusedCheck } from "../../utils/shells.ts"

const GREET = new Bun.CryptoHasher("sha256").update("#server#greet").digest("hex").slice(0, 16)

let site: Fixture

beforeAll(async () => {
  site = await buildFixture("shells-static")
}, 120_000)
afterAll(() => site?.close())

const publicFile = (path: string) => Bun.file(join(site.root, ".output/public", path))

test("on static the shell is the written file: the fallback and the pending id, no value and no resolve script", async () => {
  const html = await publicFile("product/index.html").text()
  expect(html).toContain("<h1>Lamp</h1>")
  expect(html).toContain('<p id="greeting-fallback">Loading the greeting</p>')
  expect(html).toContain('"greeting":["$Q",0]')
  expect(html).not.toContain("Hello")
  expect(html).not.toContain("__hamur_resolve")
  expect(html.endsWith("</body></html>")).toBe(true)
  expect(await site.html("/product")).toBe(html)
})

test("a lazy read on a static shell is in the file, settled", async () => {
  const html = await publicFile("visit/index.html").text()
  expect(html).toContain('<p id="hours">Open until six</p>')
  expect(html).not.toContain("hours-fallback")
})

test("a lazy read whose handler calls one with authorize fails the build of a static shell", async () => {
  const prepare = async (root: string) => {
    await addCheckedHandler(root)
    const visit = join(root, "app/pages/visit.tsx")
    await Bun.write(visit, (await readFile(visit, "utf8")).replaceAll("getHours", "getSummary"))
  }
  await expect(buildFixture("shells-static", { prepare })).rejects.toThrow(refusedCheck("/visit"))
}, 120_000)

test("a handler's answer file is refused when it calls one with authorize", async () => {
  const prepare = async (root: string) => {
    await addCheckedHandler(root)
    await Bun.write(
      join(root, "server/functions/hours.ts"),
      `import { defineHandler } from "hamur/server"
import { showDocument } from "../documents.ts"

export const getHours = defineHandler({
  method: "GET",
  prerender: { inputs: () => ["guarded"] },
  handler: async (day?: string) => (day === "guarded" ? await showDocument() : "Open until six"),
})
`,
    )
  }
  await expect(buildFixture("shells-static", { prepare })).rejects.toThrow(refusedCheck("getHours"))
}, 120_000)

test("a static shell has no _payload.json, so a navigation to it loads the document", async () => {
  expect(await publicFile("product/_payload.json").exists()).toBe(false)
  expect(await publicFile("_payload.json").exists()).toBe(true)
})

test("the hole's handler answer is the prerendered anonymous one, which the browser's load reads", async () => {
  expect(parse(await publicFile(`_hamur/fn/${GREET}/${functionInputHash("guest")}.json`).text())).toEqual({
    value: "Hello guest",
  })
})

test("hamur.json lists a static shell as a prerendered page", async () => {
  const info = JSON.parse(await readFile(join(site.root, ".output/hamur.json"), "utf8")) as { prerendered: string[] }
  expect(info.prerendered).toContain("/product")
})

test("a static shell whose payload would leave out a route's data fails the build, naming the route", async () => {
  const prepare = (root: string) =>
    Bun.write(
      join(root, "app/pages/product.load.ts"),
      `import { greet } from "#server";\n\nexport const serialization = "never";\n\nexport function load() {\n  return { title: "Lamp", greeting: greet("guest") };\n}\n`,
    ).then(() => {})
  await expect(buildFixture("shells-static", { prepare })).rejects.toThrow(
    '/product: the payload of a shell leaves out the data of product (serialization "never", or "auto" over 8192 bytes); on the static preset a shell has no payload file, so its document must hold every route\'s data',
  )
}, 120_000)
