import { expect, test } from "bun:test"
import { i18nOf } from "./bind.ts"

test("useI18n without the i18n module throws HAMUR_E5836", () => {
  expect(() => i18nOf({} as never)).toThrow('useI18n() needs the "@hamur/i18n" module: app.i18n is missing')
  expect(() => i18nOf({} as never)).toThrow(expect.objectContaining({ code: "HAMUR_E5836" }))
})
