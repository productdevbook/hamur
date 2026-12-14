import { expect, test } from "bun:test"
import { unwrap } from "./envelope.ts"

test("bytes that are not wrapped are refused with their code", () => {
  expect(() => unwrap(new Uint8Array([97]), "k")).toThrow("HAMUR_E2195 Storage item k is not in the storage format")
})
