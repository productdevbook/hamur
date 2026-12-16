import { expect, test } from "bun:test"
import { defineConfig } from "hamur"
import blob from "./index.ts"

function typeChecks() {
  blob()
  const configured = defineConfig(() => ({ use: [blob({ driver: "fs", base: ".data/blob" })] }))
  // @ts-expect-error driver names a store
  blob({ driver: 1 })
  return configured
}

test("the options of blob are typed by its call", () => {
  expect(typeof typeChecks).toBe("function")
})
