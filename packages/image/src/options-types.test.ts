import { expect, test } from "bun:test"
import { defineConfig } from "hamur"
import image from "./index.ts"

function typeChecks() {
  image()
  const configured = defineConfig(() => ({ use: [image({ widths: [320, 640] })] }))
  // @ts-expect-error widths is a list of numbers
  image({ widths: "320" })
  return configured
}

test("the options of image are typed by its call", () => {
  expect(typeof typeChecks).toBe("function")
})
