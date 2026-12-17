import { afterAll, beforeAll, expect, test } from "bun:test"
import { join } from "node:path"
import { scrollRestoreScript, scrollRestoreText } from "../../../packages/hamur/src/runtime/scroll-restore.ts"
import { buildFixture, type Fixture } from "../../utils/app.ts"

let fixture: Fixture

beforeAll(async () => {
  fixture = await buildFixture("static-react", {
    preset: "static",
    config: { app: { rootTag: "main", rootAttrs: { class: "app", "data-x": 'a"b' } } },
  })
})

afterAll(() => fixture.close())

const file = (path: string) => Bun.file(join(fixture.root, ".output/public", path)).text()

test("a prerendered page and the SPA shell carry the root tag and its escaped attributes, closed with the same tag", async () => {
  const open = '<main id="__hamur" class="app" data-x="a&quot;b">'
  const page = await file("index.html")
  expect(page).toContain(`${open}<main><h1>Home from the loader</h1>`)
  expect(page).toContain(
    `</main>${scrollRestoreScript(scrollRestoreText("__hamur"))}<script type="application/json" id="__hamur_payload">`,
  )
  expect(page).not.toContain('<div id="__hamur"')
  const shell = await file("200.html")
  expect(shell).toContain(`${open}</main><script type="application/json" id="__hamur_payload">`)
  expect(shell).toContain('"serverRendered":false')
})
