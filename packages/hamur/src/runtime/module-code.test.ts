import { expect, test } from "bun:test"
import { codeTokens, sameCode } from "./module-code.ts"

const same = (a: string, b: string) => sameCode(codeTokens(a), codeTokens(b))

test("layout, trailing commas and a number the bundler gave a name do not make code different", () => {
  expect(
    same(
      `[[], ["label",], [], (hmr) => { var page = globalThis; page.runs++ }, false]`,
      `[ [], [\n "label"\n ], [], (hmr) => {\n var page2 = globalThis;\n page2.runs++\n }, false]`,
    ),
  ).toBe(true)
})

test("a name renamed in one place only, or onto another name, is a change", () => {
  expect(same("var page = 1; use(page)", "var page2 = 1; use(page)")).toBe(false)
  expect(same("var a = 1; var a2 = 2; use(a)", "var a2 = 1; var a = 2; use(a)")).toBe(false)
  expect(same("use(a); use(a2)", "use(a2); use(a2)")).toBe(false)
  expect(same("use(sha256)", "use(sha512)")).toBe(false)
  expect(same("use(a1)", "use(b1)")).toBe(false)
})

test("a string, a property and a number are compared as written", () => {
  expect(same(`x = "label1"`, `x = "label2"`)).toBe(false)
  expect(same("x.count", "x.count2")).toBe(false)
  expect(same("x = 1", "x = 2")).toBe(false)
  expect(same("x = 1", "x = 1; y()")).toBe(false)
})

test("a number is one token, and a comma counts except before a closing bracket", () => {
  expect(same("x = [10, 20]", "x = [1020]")).toBe(false)
  expect(same("s.split(/, /)", "s.split(/ /)")).toBe(false)
  expect(same("x = [1.5e+3, .5, 0x1f, 10n]", "x = [\n 1.5e+3, .5, 0x1f, 10n,\n ]")).toBe(true)
  const sent = codeTokens("[[],[1,2],false]")
  expect(sameCode(sent, codeTokens("[\n [],\n [1, 2],\n false,\n ], next", 0, sent.length))).toBe(true)
})
