import { expect, test } from "bun:test"
import { checkAction, checkResourceType } from "./check.ts"
import type { AuthzSet } from "./define.ts"

const set = { actions: { view: { type: "Action", id: "view", groups: [] } }, index: {} } as unknown as AuthzSet

test("an action the schema does not declare is HAMUR_E2299", () => {
  expect(() => checkAction(set, "drop")).toThrow(/^HAMUR_E2299 "drop" is not an action of the authorization schema/)
  expect(() => checkAction(set, "view")).not.toThrow()
})

test("a resource of a type the action does not apply to is HAMUR_E2300", () => {
  expect(() => checkResourceType(set, "view", { type: "User", id: "ada" }, "Document", "authorize got")).toThrow(
    /^HAMUR_E2300 authorize got a Document; action "view" applies to no resource/,
  )
})
