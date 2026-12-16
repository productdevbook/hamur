import { expect, test } from "bun:test"
import { defineConfig } from "hamur"
import devtools from "./index.ts"

function typeChecks() {
  devtools()
  const configured = defineConfig(() => ({ use: [devtools({ shortcut: false, placement: "bottom-center" })] }))
  // @ts-expect-error shortcut is a string or false
  devtools({ shortcut: 1 })
  return configured
}

test("the options of devtools are typed by its call", () => {
  expect(typeof typeChecks).toBe("function")
})
