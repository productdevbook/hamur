import { expect, test } from "bun:test"
import { serverComponentUid } from "./server-uid.ts"

function djb2(text: string): number {
  let hash = 5381
  for (let at = 0; at < text.length; at++) hash = (Math.imul(hash, 33) ^ text.charCodeAt(at)) >>> 0
  return hash
}

test("two props texts with equal djb2 hashes get different uids", () => {
  const [first, second] = ["nbmtlcea", "kmoufthx"]
  expect(djb2(first!)).toBe(djb2(second!))
  expect(serverComponentUid("Card", first!)).not.toBe(serverComponentUid("Card", second!))
})

test("a uid is the name and the same text gives the same uid", () => {
  expect(serverComponentUid("Card", '{"text":"hello"}')).toMatch(/^Card-[0-9a-z]+$/)
  expect(serverComponentUid("Card", '{"text":"hello"}')).toBe(serverComponentUid("Card", '{"text":"hello"}'))
  expect(serverComponentUid("Card", '{"text":"hello"}')).not.toBe(serverComponentUid("Card", '{"text":"bye"}'))
})
