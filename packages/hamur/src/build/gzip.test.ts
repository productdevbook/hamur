import { expect, test } from "bun:test"
import { gzipBytes } from "./gzip.ts"

test("the header's OS byte is Unix whatever the platform wrote, and the bytes still decompress", () => {
  const input = new TextEncoder().encode("the same bytes on every platform\n".repeat(50))
  const output = gzipBytes(input, { level: 9 })
  expect(output[9]).toBe(3)
  expect(Bun.gunzipSync(output)).toEqual(input)
})
