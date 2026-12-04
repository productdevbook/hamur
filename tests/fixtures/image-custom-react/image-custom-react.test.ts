import { afterAll, beforeAll, expect, test } from "bun:test"
import { buildFixture, type Fixture } from "../../utils/app.ts"

let fixture: Fixture

beforeAll(async () => {
  fixture = await buildFixture("image-custom-react")
})

afterAll(() => fixture.close())

test("a preset renders the custom provider's URL with the preset's modifiers, and a prop overrides one", async () => {
  const html = await fixture.html("/")
  expect(html).toContain('src="https://img.example.com/a.jpg?w=64&amp;h=64&amp;fit=cover&amp;fmt=webp"')
  expect(html).toContain("https://img.example.com/a.jpg?w=128&amp;h=128&amp;fit=cover&amp;fmt=webp")
})
