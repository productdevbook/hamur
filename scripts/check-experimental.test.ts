import { expect, test } from "bun:test"
import { readFileSync } from "node:fs"
import { checkExperimental, PAGE, type Tables } from "./check-experimental.ts"
import { EXPERIMENTAL_KEYS, EXPERIMENTAL_MOVED, EXPERIMENTAL_REMOVED } from "../packages/hamur/src/config/validate.ts"
import { DIAGNOSTICS } from "../packages/hamur/src/shared/diagnostics.ts"

const messages = {
  moved: DIAGNOSTICS.HAMUR_W0252.messages[0],
  removed: DIAGNOSTICS.HAMUR_W0253.messages[0],
}

const page = `# Experimental keys

## Every key

| Key | What | At 1.0 |
| --- | --- | --- |
| \`experimental.a\` | a | stays: a draft |

## Keys that moved

HAMUR_W0252 ${messages.moved}

| Old key | New key | Value |
| --- | --- | --- |
| \`experimental.b\` | \`c.b\` | \`boolean \\| { x }\` |

## Keys that were removed

HAMUR_W0253 ${messages.removed}

| Key | Removed |
| --- | --- |
| \`experimental.d\` | 1.2.0: use \`e\` |
`

const tables: Tables = { keys: ["a"], moved: { b: "c.b" }, removed: { d: "1.2.0: use e" }, messages }

test("a page that matches the tables has no problem", () => {
  expect(checkExperimental(page, tables)).toEqual([])
})

test("a key missing from the page, or a row the config does not have, is a problem", () => {
  expect(checkExperimental(page, { ...tables, keys: ["a", "z"] })).toEqual([
    'experimental.z is a key of the config and has no row under "Every key"',
  ])
  expect(checkExperimental(page, { ...tables, keys: [] })).toEqual([
    '"Every key" lists experimental.a, which the config does not have',
  ])
})

test("a key with no word about 1.0 is a problem", () => {
  expect(checkExperimental(page.replace("stays: a draft", "a draft"), tables)).toEqual([
    'experimental.a says nothing about 1.0: its last cell starts with "stays" or "graduates"',
  ])
})

test("a moved or removed key the page lacks, or names wrongly, is a problem", () => {
  expect(checkExperimental(page, { ...tables, moved: { b: "c.b", q: "r" } })).toEqual([
    'experimental.q moved to r and has no row under "Keys that moved"',
  ])
  expect(checkExperimental(page, { ...tables, moved: { b: "other" } })).toEqual([
    '"Keys that moved" says experimental.b is now c.b; the config says other',
  ])
  expect(checkExperimental(page, { ...tables, moved: {} })).toEqual([
    '"Keys that moved" lists experimental.b, which the config does not move',
  ])
  expect(checkExperimental(page, { ...tables, removed: { d: "1.3.0: use e" } })).toEqual([
    '"Keys that were removed" does not say "1.3.0: use e" for experimental.d',
  ])
  expect(checkExperimental(page, { ...tables, removed: {} })).toEqual([
    '"Keys that were removed" lists experimental.d, which the config does not remove',
  ])
})

test("a page that names neither code nor line is a problem", () => {
  expect(checkExperimental(page.replace("HAMUR_W0252", "W").replace(messages.removed, "gone"), tables)).toEqual([
    "the page does not name HAMUR_W0252",
    `the page does not give the line of HAMUR_W0253: ${messages.removed}`,
  ])
})

test("the docs page says what the config does", () => {
  const text = readFileSync(new URL(`../${PAGE}`, import.meta.url), "utf8")
  expect(
    checkExperimental(text, {
      keys: EXPERIMENTAL_KEYS,
      moved: EXPERIMENTAL_MOVED,
      removed: EXPERIMENTAL_REMOVED,
      messages,
    }),
  ).toEqual([])
})
