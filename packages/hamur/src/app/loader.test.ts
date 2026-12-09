import { expect, test } from "bun:test"
import { fail, isActionFailure } from "./action.ts"
import { diagnostic } from "../shared/diagnostic-link.ts"

test("fail() refuses a status outside 400–499; isActionFailure tells a failure from a look-alike", () => {
  expect(() => fail(500)).toThrow(diagnostic("HAMUR_E3018", "fail() status must be 400–499 (got 500)"))
  expect(() => fail(399)).toThrow(diagnostic("HAMUR_E3018", "fail() status must be 400–499 (got 399)"))
  expect(isActionFailure(fail(400))).toBe(true)
  expect(isActionFailure({ status: 400, data: undefined })).toBe(false)
})
