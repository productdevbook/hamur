import { expect, test } from "bun:test"
import { defineConfig } from "hamur"
import icon from "./index.ts"

function typeChecks() {
  icon()
  const configured = defineConfig(() => ({ use: [icon({ cssClasses: true, size: 24 })] }))
  // @ts-expect-error cssClasses is a boolean
  icon({ cssClasses: "yes" })
  return configured
}

test("the options of icon are typed by its call", () => {
  expect(typeof typeChecks).toBe("function")
})
