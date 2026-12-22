import { expect, test } from "bun:test"
import { currentRequestContext } from "../../server/context.ts"
import { readHeaderTests } from "../../../../../tests/utils/read-headers.ts"

readHeaderTests({ server: { logLevel: "silent", asyncContext: false } }, false)

test("no handler of this file made a request context", () => {
  expect(currentRequestContext()).toBeUndefined()
})
