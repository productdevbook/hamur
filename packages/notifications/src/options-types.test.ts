import { expect, test } from "bun:test"
import { defineConfig } from "hamur"
import notifications from "./index.ts"

function typeChecks() {
  notifications()
  const configured = defineConfig(() => ({ use: [notifications({ table: "inbox", queue: false })] }))
  // @ts-expect-error table is a name
  notifications({ table: 1 })
  return configured
}

test("the options of notifications are typed by its call", () => {
  expect(typeof typeChecks).toBe("function")
})
