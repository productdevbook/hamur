import { expect, test } from "bun:test"
import { formatLog } from "./errors.ts"

const root = "/work/app"

test("a position is printed as file:line:column with the source line and a caret", () => {
  const log = { message: "bad", position: { file: "/work/app/app/a.ts", line: 2, column: 5, lineText: "let x = ;" } }
  expect(formatLog(root, log)).toBe("app/a.ts:2:5: bad\n  2 | let x = ;\n    |     ^")
})

test("Bun's position is dropped when the message carries its own file:line:column", () => {
  const message =
    'app/pages/login.svelte:3:9: The $ prefix is reserved\n  3 | import { $fetch } from "hamur/app"\n    |          ^'
  const file = "/work/app/app/pages/login.svelte"
  expect(formatLog(root, { message, position: { file, line: 0, column: 0 } })).toBe(message)
  expect(formatLog(root, { message, position: { file, line: 1, column: 0 } })).toBe(message)
})

test("a 0:0 position without a location in the message keeps the file alone", () => {
  expect(formatLog(root, { message: "boom", position: { file: "/work/app/app/a.ts", line: 0, column: 0 } })).toBe(
    "app/a.ts: boom",
  )
  expect(formatLog(root, { message: "boom", position: { line: 0, column: 0 } })).toBe("boom")
})

test("a 0:0 position whose message starts with the file is not prefixed again", () => {
  const position = { file: "/work/app/app/pages/x.mdx", line: 0, column: 0 }
  for (const message of [
    "app/pages/x.mdx: HAMUR_E1265 MDX needs an adapter that renders JSX",
    "app/pages/x.mdx is MDX; it needs @mdx-js/mdx in the app",
    "app/pages/x.mdx(3,12): error: Could not parse expression with acorn",
  ])
    expect(formatLog(root, { message, position })).toBe(message)
  expect(formatLog(root, { message: "app/pages/x.mdxy: boom", position })).toBe(
    "app/pages/x.mdx: app/pages/x.mdxy: boom",
  )
})

test("a log without a position keeps String(log)", () => {
  expect(formatLog(root, { message: "m", toString: () => "ResolveMessage: m" } as never)).toBe("ResolveMessage: m")
})
