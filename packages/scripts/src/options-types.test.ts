import { expect, test } from "bun:test"
import { defineConfig } from "hamur"
import scripts from "./index.ts"

function typeChecks() {
  scripts()
  const configured = defineConfig(() => ({ use: [scripts({ bundle: ["https://example.com/a.js"] })] }))
  // @ts-expect-error bundle is a list
  scripts({ bundle: "https://example.com/a.js" })
  return configured
}

test("the options of scripts are typed by its call", () => {
  expect(typeof typeChecks).toBe("function")
})
