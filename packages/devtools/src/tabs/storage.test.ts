import { expect, test } from "bun:test"
import { convertEditor, editorOf, itemOf } from "./storage.ts"

test("an item opens in the editor mode of its type", () => {
  expect(editorOf({ type: "json", value: { a: 1 } })).toEqual({ mode: "json", text: '{\n  "a": 1\n}' })
  expect(editorOf({ type: "text", value: "hi", raw: true })).toEqual({ mode: "text", text: "hi" })
  expect(editorOf({ type: "bytes", value: "00ff" })).toEqual({ mode: "hex", text: "00ff" })
})

test("switching modes converts text and hex through UTF-8 and refuses bytes that are not UTF-8", () => {
  expect(convertEditor("hé", "text", "hex")).toBe("68c3a9")
  expect(convertEditor("68 c3 a9", "hex", "text")).toBe("hé")
  expect(convertEditor('{"a":1}', "json", "text")).toBe('{"a":1}')
  expect(() => convertEditor("ff", "hex", "json")).toThrow("These bytes are not UTF-8 text; keep the Hex mode")
})

test("the editor's text becomes the PUT body of its mode, keeping raw", () => {
  expect(itemOf('{ "a": [1] }', "json", false)).toEqual({ type: "json", value: { a: [1] } })
  expect(itemOf("hi", "text", true)).toEqual({ type: "text", value: "hi", raw: true })
  expect(itemOf("00 FF", "hex", false)).toEqual({ type: "bytes", value: "00ff" })
  expect(() => itemOf("{", "json", false)).toThrow(/^The value must be JSON: /)
  expect(() => itemOf("abc", "hex", false)).toThrow("Hex is two digits per byte, 0-9 and a-f")
})
