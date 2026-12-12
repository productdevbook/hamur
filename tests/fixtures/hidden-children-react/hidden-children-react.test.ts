import { afterAll, beforeAll, expect, spyOn, test } from "bun:test"
import { diagnostic } from "../../../packages/hamur/src/shared/diagnostics/index.ts"
import { buildFixture, type Fixture } from "../../utils/app.ts"

let fixture: Fixture
let warnings: string[] = []

beforeAll(async () => {
  const warn = spyOn(console, "warn").mockImplementation(() => {})
  try {
    fixture = await buildFixture("hidden-children-react")
  } finally {
    warnings = warn.mock.calls.map((call) => String(call[0]))
    warn.mockRestore()
  }
})

afterAll(() => fixture.close())

test("a page with child pages that renders no Outlet is a build warning", () => {
  expect(warnings).toContain(
    `[hamur] ${diagnostic("HAMUR_W1238", 'Route "item" rendered no Outlet; "item-id" is not shown')}`,
  )
})

test("a page that renders an Outlet itself, or through a component it imports, is not warned about", () => {
  expect(warnings.filter((line) => line.includes("HAMUR_W1238"))).toHaveLength(1)
})

test("a path below a page without an Outlet shows the page, as the warning says", async () => {
  const html = await fixture.html("/item/1")
  expect(html).toContain("List of items")
  expect(html).not.toContain("One item")
})
