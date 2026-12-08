import { expect, test } from "bun:test"
import { mask } from "./source.ts"

test("a backtick inside a regex literal does not open a template", () => {
  const text = 'const FENCE = /^(`{3,})$/\nthrow new Error("after")\n'
  expect(mask(text, true)).toBe(text)
  expect(mask(text, false)).toBe('const FENCE = /         /\nthrow new Error("     ")\n')
})

test("a slash after a value is division, not a regex", () => {
  const text = "const half = total / 2 + `${a / b}`\n"
  expect(mask(text, true)).toBe(text)
})

test("a slash inside a regex character class does not end it", () => {
  const text = 'const r = /[/`]/g; const s = "x"\n'
  expect(mask(text, false)).toBe('const r = /     /g; const s = " "\n')
})

test("a regex after return is masked", () => {
  const text = "function f() { return /`/.test(x) }\n"
  expect(mask(text, false)).toBe("function f() { return / /.test(x) }\n")
})

test("a slash after a non-null assertion is division", () => {
  const text = "const s = `${time! / 1000}s`; const t = `x`\n"
  expect(mask(text, false)).toBe("const s = `${time! / 1000} `; const t = ` `\n")
})
