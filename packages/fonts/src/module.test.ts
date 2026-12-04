import { expect, test } from "bun:test"
import module from "./index.ts"

test("the module is named fonts", () => {
  expect(module.meta).toEqual({ name: "fonts", configKey: "fonts", hooks: ["fonts:providers", "fonts:resolved"] })
})
