import { expect, test } from "bun:test"
import { defineConfig } from "hamur"
import ogImage from "./index.ts"

function typeChecks() {
  ogImage()
  const configured = defineConfig(() => ({ use: [ogImage({ width: 1200, height: 630 })] }))
  // @ts-expect-error width is a number
  ogImage({ width: "wide" })
  return configured
}

test("the options of og-image are typed by its call", () => {
  expect(typeof typeChecks).toBe("function")
})
