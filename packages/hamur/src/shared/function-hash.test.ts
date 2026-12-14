import { describe, expect, test } from "bun:test"
import { functionInputHash, sha256Hex } from "./function-hash.ts"
import { DiagnosticError } from "./diagnostic-link.ts"
import { stringify } from "./serialize.ts"

const reference = (text: string) => new Bun.CryptoHasher("sha256").update(text).digest("hex")

describe("sha256Hex", () => {
  test("matches Bun's SHA-256 across the padding boundaries", () => {
    for (const length of [0, 1, 55, 56, 63, 64, 65, 119, 120, 1000]) {
      const text = "é".repeat(length)
      expect(sha256Hex(new TextEncoder().encode(text))).toBe(reference(text))
    }
  })
})

describe("functionInputHash", () => {
  test("is 16 hex digits of SHA-256 over stringify(input)", () => {
    for (const input of [undefined, "a", 12, { id: "çalı", at: new Date(0) }, [1, [2]]]) {
      expect(functionInputHash(input)).toBe(reference(stringify(input, "input")).slice(0, 16))
    }
    expect(functionInputHash("a")).toMatch(/^[0-9a-f]{16}$/)
  })

  test("differs between inputs and refuses what stringify refuses", () => {
    expect(functionInputHash("a")).not.toBe(functionInputHash("b"))
    expect(() => functionInputHash(() => 1)).toThrow(DiagnosticError)
  })
})
