import { expect, test } from "bun:test"
import { ENTRY_MAX_BYTES, assertEntryFits, entrySize } from "./entry-size.ts"

const refusal = (row: Record<string, unknown>) => {
  try {
    assertEntryFits(row)
  } catch (error) {
    return { status: (error as { status: number }).status, message: (error as Error).message }
  }
  return undefined
}

test("the size is the bytes of the text and JSON columns as written", () => {
  expect(entrySize({ id: "posts/a", path: "/a" })).toBe(9)
  expect(entrySize({ title: "é", emoji: "😀" })).toBe(2 + 4)
  expect(entrySize({ data: { a: "b" }, body: [1, 2] })).toBe('{"a":"b"}'.length + "[1,2]".length)
  expect(
    entrySize({ version: 7, hidden: 0, flag: true, published_at: new Date(), trashed_at: null, review: undefined }),
  ).toBe(0)
})

test("a row of 1,900,000 bytes fits; one more byte answers 413 with the size in MB", () => {
  expect(refusal({ data: "x".repeat(ENTRY_MAX_BYTES) })).toBeUndefined()
  expect(refusal({ data: "x".repeat(ENTRY_MAX_BYTES + 1) })).toEqual({
    status: 413,
    message:
      "This entry is 1.9 MB; an entry holds at most 1.9 MB of text and blocks. Move images to the media library or split the page.",
  })
  expect(refusal({ data: "x".repeat(2_100_000) })?.message).toStartWith("This entry is 2.1 MB;")
})

test("multi-byte text counts its bytes, not its characters", () => {
  expect(refusal({ data: "é".repeat(950_000) })?.status).toBeUndefined()
  expect(refusal({ data: "é".repeat(950_001) })?.status).toBe(413)
})
