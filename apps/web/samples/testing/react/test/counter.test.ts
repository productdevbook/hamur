import { hasBrowser } from "hamur/test"
import { mountSuspended, renderSuspended } from "@hamur/test-utils/react"
import { expect, test } from "bun:test"
import type Counter from "../app/components/Counter.tsx"

test("renderSuspended renders the counter on the server with its props", async () => {
  const { html } = await renderSuspended("app/components/Counter.tsx", { props: { start: 3 } })
  expect(html).toMatch(/<button[^>]*>(?:<!--[^>]*-->)*3(?:<!--[^>]*-->)*<\/button>/)
}, 60_000)

test.skipIf(!hasBrowser())(
  "the counter mounted in a browser counts a click and takes new props",
  async () => {
    const counter = await mountSuspended<typeof Counter>("app/components/Counter.tsx", { props: { start: 0 } })
    try {
      expect(await counter.text()).toBe("0")
      await counter.click("button")
      expect(await counter.text()).toBe("1")
      await counter.setProps({ start: 5 })
      expect(await counter.text()).toBe("5")
    } finally {
      await counter.unmount()
    }
  },
  120_000,
)
