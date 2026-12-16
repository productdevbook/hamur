import { expect, test } from "bun:test"
import { defineConfig } from "hamur"
import auth from "./index.ts"

function typeChecks() {
  auth()
  const configured = defineConfig(() => ({ use: [auth({ loadStrategy: "client-only" })] }))
  // @ts-expect-error loadStrategy is one of the named strategies
  auth({ loadStrategy: "later" })
  return configured
}

test("the options of auth are typed by its call", () => {
  expect(typeof typeChecks).toBe("function")
})
