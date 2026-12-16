import { expect, test } from "bun:test"
import { defineConfig } from "hamur"
import tailwind from "./index.ts"

function typeChecks() {
  const configured = defineConfig(() => ({ use: [tailwind()] }))
  // @ts-expect-error tailwind takes no options
  tailwind({ prefix: "tw" })
  return configured
}

test("tailwind takes no options in its call", () => {
  expect(typeof typeChecks).toBe("function")
})
