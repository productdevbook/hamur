import { expect, test } from "bun:test"
import { checkGlobals, globalInput } from "./globals.ts"

test("a global's runtime config value: an object is its input, a string its src, false drops it", () => {
  expect(globalInput("support", { src: "/w.js", defer: true })).toEqual({ src: "/w.js", defer: true })
  expect(globalInput("support", "https://cdn.test/w.js")).toEqual({ src: "https://cdn.test/w.js" })
  expect(globalInput("support", false)).toBeUndefined()
  expect(globalInput("support", undefined)).toBeUndefined()
})

test("any other value throws a message that names the global", () => {
  expect(() => globalInput("chatWidget", true)).toThrow(
    "scripts: globals.chatWidget must be { src } or false (got true)",
  )
  expect(() => globalInput("chatWidget", true)).toThrow(expect.objectContaining({ code: "HAMUR_E6316" }))
  expect(() => globalInput("chatWidget", { src: 5 })).toThrow(expect.objectContaining({ code: "HAMUR_E6317" }))
  expect(() => globalInput("chatWidget", 5)).toThrow("scripts: globals.chatWidget must be { src } or false (got 5)")
  expect(() => globalInput("chatWidget", null)).toThrow(
    "scripts: globals.chatWidget must be { src } or false (got null)",
  )
  expect(() => globalInput("chatWidget", { src: 5 })).toThrow(
    "scripts: globals.chatWidget.src must be a non-empty string (got 5)",
  )
  expect(() => globalInput("chatWidget", "")).toThrow(
    'scripts: globals.chatWidget.src must be a non-empty string (got "")',
  )
  expect(() => globalInput("chatWidget", { src: "w.js" })).toThrow(
    'scripts: globals.chatWidget.src "w.js" must be an absolute http or https URL, or start with "/"',
  )
})

test("checkGlobals checks every global once, as the server door does at start", () => {
  expect(() => checkGlobals(undefined)).not.toThrow()
  expect(() => checkGlobals({ globals: false })).not.toThrow()
  expect(() => checkGlobals({ globals: { a: { src: "/a.js" }, b: false } })).not.toThrow()
  expect(() => checkGlobals({ globals: { a: { src: "/a.js" }, b: true } })).toThrow(
    "scripts: globals.b must be { src } or false (got true)",
  )
  expect(() => checkGlobals({ globals: 5 })).toThrow("scripts: globals must be an object or false (got 5)")
})
