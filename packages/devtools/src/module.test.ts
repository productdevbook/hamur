import { expect, test } from "bun:test"
import module from "./index.ts"

test("the module is named devtools and reads the devtools key", () => {
  expect(module.meta).toEqual({ name: "devtools", configKey: "devtools" })
})
