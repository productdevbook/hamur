import { afterAll, beforeAll, expect, test } from "bun:test"
import { scrollRestoreScript, scrollRestoreText } from "../../../packages/hamur/src/runtime/scroll-restore.ts"
import { buildFixture, type Fixture } from "../../utils/app.ts"

let fixture: Fixture

beforeAll(async () => {
  fixture = await buildFixture("seo-basic", { config: { app: { rootTag: "main", rootAttrs: { class: "app" } } } })
})

afterAll(() => fixture.close())

test("the server-rendered document writes the root as <main id class> and closes it with </main>", async () => {
  const html = await fixture.html("/")
  expect(html).toContain('<main id="__hamur" class="app">')
  expect(html).toContain(
    `</main>${scrollRestoreScript(scrollRestoreText("__hamur"))}<script type="application/json" id="__hamur_payload">`,
  )
  expect(html).not.toContain('<div id="__hamur"')
})
