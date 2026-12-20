import { expect, test } from "bun:test"
import { parseAddress } from "../../../mail/src/address.ts"
import { checkFormsTo } from "./forms-to.ts"

test("formsTo takes the bare addresses a mail can be sent to, and null for none", () => {
  expect(checkFormsTo(null)).toBe("")
  for (const address of [
    "ada@example.com",
    "Ada.B+c@example.com",
    "ada@localhost",
    "ada@bücher.example",
    "é@example.com",
  ]) {
    expect(checkFormsTo(address)).toBe(address)
    expect(parseAddress({ address }), address).toBeDefined()
  }
  for (const address of [
    ".ada@example.com",
    "ada.@example.com",
    "a..da@example.com",
    "a,b@example.com",
    "ada@-example.com",
    "ada@example..com",
    "ada@example.com.",
    "ada@exa_mple.com",
    "ada@example.com:25",
    `${"a".repeat(65)}@example.com`,
    `${"é".repeat(33)}@example.com`,
    `a@${"b".repeat(64)}.com`,
  ]) {
    expect(() => checkFormsTo(address), address).toThrow("settings.formsTo must be one address")
    expect(parseAddress({ address }), address).toBeUndefined()
  }
})
