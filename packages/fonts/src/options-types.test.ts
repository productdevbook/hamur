import { expect, test } from "bun:test"
import { defineConfig } from "hamur"
import fonts from "./index.ts"

function typeChecks() {
  fonts()
  const configured = defineConfig(() => ({ use: [fonts({ priority: ["local", "google"], fallbacks: false })] }))
  // @ts-expect-error priority is a list
  fonts({ priority: "local" })
  return configured
}

test("the options of fonts are typed by its call", () => {
  expect(typeof typeChecks).toBe("function")
})
