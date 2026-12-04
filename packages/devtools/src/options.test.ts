import { expect, test } from "bun:test"
import { resolveOptions } from "./options.ts"

test("the defaults", () => {
  expect(resolveOptions(undefined)).toEqual({ enabled: true, shortcut: "shift+alt+d", placement: "bottom-center" })
  expect(resolveOptions({ enabled: false, shortcut: false, placement: "top-left" })).toEqual({
    enabled: false,
    shortcut: false,
    placement: "top-left",
  })
})

test("a wrong value fails with the option's message", () => {
  expect(() => resolveOptions({ enabled: "yes" as never })).toThrow('devtools.enabled must be a boolean (got "yes")')
  expect(() => resolveOptions({ shortcut: "shift+alt" })).toThrow(
    'devtools.shortcut must be a key combination such as "shift+alt+d", or false (got "shift+alt")',
  )
  expect(() => resolveOptions({ shortcut: true as never })).toThrow(
    'devtools.shortcut must be a key combination such as "shift+alt+d", or false (got true)',
  )
  expect(() => resolveOptions({ placement: "middle" as never })).toThrow(
    'devtools.placement must be one of "bottom-center", "bottom-left", "bottom-right", "top-center", "top-left", "top-right" (got "middle")',
  )
})
