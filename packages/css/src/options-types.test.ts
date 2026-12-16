import { expect, test } from "bun:test"
import { defineConfig } from "hamur"
import css from "./index.ts"

function typeChecks() {
  css()
  const configured = defineConfig(() => ({ use: [css({ sass: { loadPaths: ["styles"] }, postcss: false })] }))
  // @ts-expect-error postcss is a boolean or an object
  css({ postcss: "yes" })
  return configured
}

test("the options of css are typed by its call", () => {
  expect(typeof typeChecks).toBe("function")
})
