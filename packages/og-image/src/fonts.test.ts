import { expect, test } from "bun:test"
import { coversAny, emojiCodePoints, fontStyle, holdsEmoji, parseRange, withFonts } from "./fonts.ts"

test("emoji are found in the text, not in markup, styles or attributes", () => {
  expect(holdsEmoji("<h1>Launch 🚀</h1>")).toBe(true)
  expect(holdsEmoji("<h1>Launch &#x1F680;</h1>")).toBe(true)
  expect(holdsEmoji("<h1>Launch &#128640;</h1>")).toBe(true)
  expect(holdsEmoji("🇹🇷")).toBe(true)
  expect(holdsEmoji('<p title="🚀" style="content:\'🚀\'">Plain</p><style>.a::before{content:"🚀"}</style>')).toBe(
    false,
  )
  expect(holdsEmoji("<p>1 # é</p>")).toBe(false)
})

test("the code points of an emoji include its joiners and selectors", () => {
  expect(emojiCodePoints("👨‍👩‍👧 ❤️").sort((a, b) => a - b)).toEqual(
    [0x2764, 0x200d, 0xfe0f, 0x1f467, 0x1f468, 0x1f469].sort((a, b) => a - b),
  )
})

test("a unicode-range is read with its wildcards and singles", () => {
  expect(parseRange("U+0000-00FF, U+0131, U+4??")).toEqual([
    [0, 0xff],
    [0x131, 0x131],
    [0x400, 0x4ff],
  ])
  expect(coversAny("U+1F600-1F64F", [0x1f680])).toBe(false)
  expect(coversAny("U+1F600-1F64F", [0x1f680, 0x1f601])).toBe(true)
  expect(coversAny(undefined, [1])).toBe(true)
})

test("no font data writes nothing in front of the HTML", () => {
  expect(withFonts("<p>a</p>", undefined)).toBe("<p>a</p>")
  expect(fontStyle("<p>a 😀</p>", { css: "", families: [], emoji: [] })).toBe("")
})
