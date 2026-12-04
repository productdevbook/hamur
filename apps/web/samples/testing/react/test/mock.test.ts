import { renderComponent } from "hamur/test"
import { mockComponent } from "@hamur/test-utils/react"
import { expect, test } from "bun:test"

await mockComponent("app/components/base/Button.tsx", "test/mocks/BaseButton.tsx")

test("a component that imports the button gets the mock", async () => {
  const { html } = await renderComponent("app/components/Card.tsx")
  expect(html).toMatch(/mock:(?:<!--[^>]*-->)*Press/)
}, 60_000)
