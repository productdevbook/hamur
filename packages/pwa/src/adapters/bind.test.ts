import { expect, test } from "bun:test"
import { NO_MODULE, pwaOf } from "./bind.ts"

test("usePwa without the pwa module throws HAMUR_E6206", () => {
  expect(() => pwaOf({} as never)).toThrow(NO_MODULE)
  expect(() => pwaOf({} as never)).toThrow(expect.objectContaining({ code: "HAMUR_E6206" }))
})
