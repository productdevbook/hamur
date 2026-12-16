import { expect, test } from "bun:test"
import { defineConfig } from "hamur"
import alpine from "./index.ts"

function typeChecks() {
  alpine()
  const configured = defineConfig(() => ({ use: [alpine({ entrypoint: "./app/alpine.ts" })] }))
  // @ts-expect-error entrypoint is a file name
  alpine({ entrypoint: 1 })
  return configured
}

test("the options of alpine are typed by its call", () => {
  expect(typeof typeChecks).toBe("function")
})
