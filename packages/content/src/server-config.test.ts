import { expect, test } from "bun:test"
import { fromComponent } from "./server-config.ts"

test("a schema made by fromComponent refuses to validate at run time with HAMUR_E5386", () => {
  const schema = fromComponent("#app/components/Hero")["~standard"]
  expect(() => schema.validate({})).toThrow(expect.objectContaining({ code: "HAMUR_E5386" }))
  expect(() => schema.validate({})).toThrow(
    "fromComponent: #app/components/Hero is read only through content.config.ts at build",
  )
})
