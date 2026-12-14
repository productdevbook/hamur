import { expect, test } from "bun:test"
import { checkedStatus } from "./status.ts"

test("a status outside 200 to 599, or status text with a control character, throws a coded error", () => {
  expect(checkedStatus(404, "Not Found")).toEqual({ status: 404, statusText: "Not Found" })
  expect(() => checkedStatus(99)).toThrow(/^HAMUR_E2473 Invalid status code 99;/)
  expect(() => checkedStatus(200, "a\nb")).toThrow(/^HAMUR_E2474 Status text must not contain CR, LF or NUL;/)
})
