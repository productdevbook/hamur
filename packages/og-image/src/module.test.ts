import { expect, test } from "bun:test"
import module from "./index.ts"

test("the module is named og-image and reads the ogImage key", () => {
  expect(module.meta).toEqual({ name: "og-image", configKey: "ogImage" })
})
