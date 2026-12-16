import { expect, test } from "bun:test"
import { defineConfig } from "hamur"
import mail from "./index.ts"

function typeChecks() {
  mail()
  const configured = defineConfig(() => ({ use: [mail({ from: "hello@acme.dev", queue: true })] }))
  // @ts-expect-error queue is a boolean
  mail({ queue: "yes" })
  return configured
}

test("the options of mail are typed by its call", () => {
  expect(typeof typeChecks).toBe("function")
})
