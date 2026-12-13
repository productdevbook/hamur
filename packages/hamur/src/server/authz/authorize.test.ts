import { expect, test } from "bun:test"
import { checkAuthorizeKey } from "./authorize.ts"

test("an authorize key that is not valid is HAMUR_E2500", () => {
  const resource = () => ({ type: "Document", id: "1" })
  const wrong = [
    "view",
    null,
    [],
    { action: "view", resource, extra: 1 },
    { resource },
    { action: "view" },
    { action: "view", resource, context: 1 },
    { action: "view", resource, denyStatus: 500 },
  ]
  for (const key of wrong) expect(() => checkAuthorizeKey(key)).toThrow(/^HAMUR_E2500 /)
  expect(() => checkAuthorizeKey({ action: "view", resource, denyStatus: 404 })).not.toThrow()
})
