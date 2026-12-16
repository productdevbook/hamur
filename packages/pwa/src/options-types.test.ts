import { expect, test } from "bun:test"
import { defineConfig } from "hamur"
import pwa from "./index.ts"

function typeChecks() {
  pwa()
  const configured = defineConfig(() => ({ use: [pwa({ registerType: "autoUpdate" })] }))
  // @ts-expect-error registerType is prompt or autoUpdate
  pwa({ registerType: "never" })
  return configured
}

test("the options of pwa are typed by its call", () => {
  expect(typeof typeChecks).toBe("function")
})
