import { expect, test } from "bun:test"
import { matchesShortcut, parseShortcut } from "./shortcut.ts"

test("modifiers at most once each, then one letter, digit or f1–f12; case ignored", () => {
  expect(parseShortcut("shift+alt+d")).toEqual({ ctrl: false, alt: true, shift: true, meta: false, code: "KeyD" })
  expect(parseShortcut("Ctrl+Meta+7")).toEqual({ ctrl: true, alt: false, shift: false, meta: true, code: "Digit7" })
  expect(parseShortcut("f12")).toEqual({ ctrl: false, alt: false, shift: false, meta: false, code: "F12" })
  for (const bad of ["", "shift+alt", "shift+shift+d", "alt+dd", "f13", "hyper+d", "d+shift", "shift+"])
    expect(parseShortcut(bad)).toBeUndefined()
})

test("a keydown matches by code with exactly the given modifiers", () => {
  const shortcut = parseShortcut("shift+alt+d")!
  const key = { code: "KeyD", ctrlKey: false, altKey: true, shiftKey: true, metaKey: false }
  expect(matchesShortcut(key, shortcut)).toBe(true)
  expect(matchesShortcut({ ...key, metaKey: true }, shortcut)).toBe(false)
  expect(matchesShortcut({ ...key, altKey: false }, shortcut)).toBe(false)
  expect(matchesShortcut({ ...key, code: "KeyE" }, shortcut)).toBe(false)
})
