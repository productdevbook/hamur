import { expect, test } from "bun:test"
import { openTarget, runShortcut, shortcutsEnabled, type ShortcutActions } from "./shortcuts.ts"

function recorder(): { calls: string[]; actions: ShortcutActions } {
  const calls: string[] = []
  return {
    calls,
    actions: {
      log: (line) => void calls.push("log:" + line),
      restart: () => void calls.push("restart"),
      urls: () => void calls.push("urls"),
      open: () => void calls.push("open"),
      clear: () => void calls.push("clear"),
      quit: () => void calls.push("quit"),
    },
  }
}

test("each key calls its action and the text is trimmed", () => {
  const { calls, actions } = recorder()
  for (const text of ["r", " u ", "o", "c", "q"]) runShortcut(text, actions)
  expect(calls).toEqual(["log:restarting", "restart", "urls", "open", "clear", "quit"])
})

test("an empty line is ignored, other text is unknown and h lists the keys", () => {
  const { calls, actions } = recorder()
  runShortcut("  ", actions)
  expect(calls).toEqual([])
  runShortcut("x", actions)
  expect(calls).toEqual(['log:Unknown shortcut "x"; press h + enter to show help'])
  calls.length = 0
  runShortcut("h", actions)
  expect(calls).toHaveLength(6)
  expect(calls[0]).toBe("log:  r  restart the dev server")
})

test("only a terminal reads shortcuts, and HAMUR_DEV_SHORTCUTS decides either way", () => {
  expect(shortcutsEnabled({}, { reader: "terminal" })).toBe(true)
  for (const reader of ["agent", "ci", "pipe"] as const) expect(shortcutsEnabled({}, { reader })).toBe(false)
  expect(shortcutsEnabled({ HAMUR_DEV_SHORTCUTS: "1" }, { reader: "agent" })).toBe(true)
  expect(shortcutsEnabled({ HAMUR_DEV_SHORTCUTS: "1" }, { reader: "ci" })).toBe(true)
  expect(shortcutsEnabled({ HAMUR_DEV_SHORTCUTS: "0" }, { reader: "terminal" })).toBe(false)
})

test("openTarget joins the base and the path, and falls back to the Local URL", () => {
  expect(openTarget("http://localhost:3000/", "/", "/about")).toBe("http://localhost:3000/about")
  expect(openTarget("http://localhost:3000/", "/docs/", "/about")).toBe("http://localhost:3000/docs/about")
  expect(openTarget("http://localhost:3000/", "/", false)).toBe("http://localhost:3000/")
  expect(openTarget("http://localhost:3000/", "/", undefined)).toBe("http://localhost:3000/")
})
