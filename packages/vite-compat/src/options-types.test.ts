import { expect, test } from "bun:test"
import { defineConfig } from "hamur"
import { fromVite } from "./index.ts"

function typeChecks() {
  const configured = defineConfig(() => ({ use: [fromVite({ name: "svgr" }), fromVite([{ name: "a" }, null])] }))
  // @ts-expect-error a number is no Vite plugin
  fromVite(1)
  // @ts-expect-error a use is the call's result, not the function
  defineConfig(() => ({ use: [fromVite] }))
  return configured
}

test("fromVite takes a Vite plugin and returns a use", () => {
  expect(typeof typeChecks).toBe("function")
})
