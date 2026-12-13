import { expect, test } from "bun:test"
import { appOfCall, schemaStoreOf } from "./schema-store.ts"

test("useSchemaOrg without the seo module throws HAMUR_E6414", () => {
  expect(() => schemaStoreOf({} as never)).toThrow(expect.objectContaining({ code: "HAMUR_E6414" }))
})

test("useSchemaOrg outside an app throws HAMUR_E6415", () => {
  expect(() =>
    appOfCall(() => {
      throw new Error("no app")
    }),
  ).toThrow(expect.objectContaining({ code: "HAMUR_E6415" }))
})
