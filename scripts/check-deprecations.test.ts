import { afterEach, expect, test } from "bun:test"
import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from "node:fs"
import { tmpdir } from "node:os"
import { dirname, join } from "node:path"
import { checkDeprecations } from "./check-deprecations.ts"

const roots: string[] = []
const PAGE = "apps/web/content/16-deprecations.md"
const HEADER =
  "| Id | Deprecated | Use instead | Since | Removed in | Opt in | Warns |\n|---|---|---|---|---|---|---|\n"
const row = (id: string, cells: Partial<Record<"old" | "use" | "since" | "removed" | "opt" | "warns", string>> = {}) =>
  `| \`${id}\` | ${cells.old ?? "old"} | ${cells.use ?? "new"} | ${cells.since ?? "1.0"} | ${cells.removed ?? "2.0"} | ${cells.opt ?? "–"} | ${cells.warns ?? "yes"} |\n`
const call = (id: string) => `if (import.meta.deprecations !== false) deprecate("${id}", "a is replaced by b");\n`

function tree(source: Record<string, string>, page = ""): string {
  const root = mkdtempSync(join(tmpdir(), "hamur-deprecations-"))
  roots.push(root)
  const write = (path: string, content: string) => {
    mkdirSync(dirname(path), { recursive: true })
    writeFileSync(path, content)
  }
  for (const [path, content] of Object.entries(source)) write(join(root, "packages/hamur/src", path), content)
  write(join(root, PAGE), page)
  return root
}

afterEach(() => {
  for (const root of roots.splice(0)) rmSync(root, { recursive: true, force: true })
})

const report = (root: string, pending: string[] = []) =>
  checkDeprecations(root, pending).map((v) => `${v.file}:${v.line} ${v.detail}`)
const SRC = "packages/hamur/src"

test("1: a tag with no id", () => {
  const root = tree({ "a.ts": "/** @deprecated use b */\nexport const a = 1;\n" })
  expect(report(root)).toEqual([`${SRC}/a.ts:1 @deprecated has no id; write "@deprecated <id>: <what to use instead>"`])
})

test("2: an id that is not kebab-case, in a tag, a call and a row", () => {
  const root = tree(
    { "a.ts": "/** @deprecated Bad_Id: use b */\nexport const a = 1;\n", "b.ts": call("Other") },
    HEADER + row("Third"),
  )
  const out = report(root)
  const message = (id: string) => `deprecation id "${id}" is not kebab-case (a-z, 0-9 and "-", starting with a letter)`
  expect(out).toContain(`${SRC}/a.ts:1 ${message("Bad_Id")}`)
  expect(out).toContain(`${SRC}/b.ts:1 ${message("Other")}`)
  expect(out).toContain(`${PAGE}:3 ${message("Third")}`)
})

test("3: a call whose first argument is not a string literal", () => {
  const root = tree({ "a.ts": "if (import.meta.deprecations !== false) deprecate(id, 'x');\n" })
  expect(report(root)).toEqual([
    `${SRC}/a.ts:1 deprecate() needs a string literal as its first argument, so this check can read the id`,
  ])
})

test("4: a call outside the guard", () => {
  const root = tree({ "a.ts": 'deprecate("old-name", "a is replaced by b");\n' }, HEADER + row("old-name"))
  expect(report(root)).toEqual([
    `${SRC}/a.ts:1 deprecate("old-name", …) must be the body of "if (import.meta.deprecations !== false)", so a production build drops its message`,
  ])
})

test("4: a guard on the line before, with a brace, or as the first term of &&, passes", () => {
  const root = tree(
    {
      "a.ts":
        'if (import.meta.deprecations !== false)\n  deprecate("one-id", "a is replaced by b");\nif (import.meta.deprecations !== false) {\n  deprecate("two-id", "a is replaced by b");\n}\nif (import.meta.deprecations !== false && x) deprecate("three-id", "a is replaced by b");\n',
    },
    HEADER + row("one-id") + row("two-id") + row("three-id"),
  )
  expect(report(root)).toEqual([])
})

test("5: a tag or call with no row, once per id", () => {
  const root = tree({ "a.ts": "/** @deprecated new-name: use b */\nexport const a = 1;\n", "b.ts": call("new-name") })
  expect(report(root)).toEqual([`${SRC}/a.ts:1 deprecation "new-name" is not listed in ${PAGE}`])
})

test("6: a row that nothing uses", () => {
  const root = tree({}, HEADER + row("gone-name"))
  expect(report(root)).toEqual([
    `${PAGE}:3 "gone-name" is listed but no @deprecated tag or deprecate() call uses it; delete the row when the API is removed (the changelog keeps the history)`,
  ])
})

test("7: a row listed twice", () => {
  const root = tree({ "a.ts": call("same-id") }, HEADER + row("same-id") + row("same-id"))
  expect(report(root)).toEqual([`${PAGE}:4 "same-id" is listed twice (also at line 3)`])
})

test("8: each bad cell", () => {
  const root = tree(
    { "a.ts": call("cell-id") },
    HEADER + row("cell-id", { use: "", since: "one", removed: "1.0", opt: "soon", warns: "maybe" }),
  )
  expect(report(root)).toEqual([
    `${PAGE}:3 "cell-id" has an empty "Use instead" cell`,
    `${PAGE}:3 "cell-id": "Since" must be like 1.0, got "one"`,
    `${PAGE}:3 "cell-id": "Removed in" must be a major after Since, like 2.0, got "1.0"`,
    `${PAGE}:3 "cell-id": "Opt in" must be "–" or a flag like future.name, got "soon"`,
    `${PAGE}:3 "cell-id": "Warns" must be "yes" or "editor", got "maybe"`,
  ])
})

test("an experimental key is removed in the minor after it moved, not a major", () => {
  const root = tree(
    { "a.ts": call("moved-ok") + call("moved-late") },
    HEADER +
      row("moved-ok", { old: "`experimental.a`", since: "0.1", removed: "0.2" }) +
      row("moved-late", { old: "`experimental.b`", since: "0.1", removed: "1.0" }),
  )
  expect(report(root)).toEqual([
    `${PAGE}:4 "moved-late": an experimental key is "Removed in" the minor after Since, 0.2, got "1.0"`,
  ])
})

test("9: Warns yes with no call", () => {
  const root = tree({ "a.ts": "/** @deprecated tag-only: use b */\nexport const a = 1;\n" }, HEADER + row("tag-only"))
  expect(report(root)).toEqual([
    `${PAGE}:3 "tag-only" is listed with Warns "yes" but no deprecate("tag-only", …) call exists`,
  ])
})

test("10: Warns editor with a call, and with no tag", () => {
  const root = tree(
    { "a.ts": call("call-id"), "b.ts": call("other-id") + "/** @deprecated other-id: use b */\nexport const a = 1;\n" },
    HEADER + row("call-id", { warns: "editor" }) + row("other-id", { warns: "editor" }),
  )
  expect(report(root)).toEqual([
    `${PAGE}:3 "call-id" is listed with Warns "editor" but deprecate("call-id", …) is called; write "yes"`,
    `${PAGE}:3 "call-id" is listed with Warns "editor" but no @deprecated tag carries it`,
    `${PAGE}:4 "other-id" is listed with Warns "editor" but deprecate("other-id", …) is called; write "yes"`,
  ])
})

test("the three rows of the page with their call sites and tags give no violation", () => {
  const root = tree(
    {
      "app/error.ts": `/** @deprecated create-error-status-code: use status */\nexport const a = 1;\n${call("create-error-status-code")}/** @deprecated create-error-status-message: use statusText */\nexport const b = 1;\n${call("create-error-status-message")}`,
      "app/prefetch.ts": call("link-prefetch-string"),
    },
    HEADER + row("create-error-status-code") + row("create-error-status-message") + row("link-prefetch-string"),
  )
  expect(report(root)).toEqual([])
})

test('a string "@deprecated", a commented call, the definition file and test files give none', () => {
  const root = tree({
    "a.ts": 'const text = "/** @deprecated nope */";\n// deprecate("x-y", "z");\n',
    "shared/deprecate.ts": 'deprecate("def-id", "x");\n',
    "a.test.ts": "/** @deprecated */\n",
  })
  expect(report(root)).toEqual([])
})

test("a name in pending with no tag left is reported; one with a tag is read for nothing", () => {
  const root = tree({ "old.ts": "export const a = 1;\n", "kept.ts": "/** @deprecated use b */\nexport const a = 1;\n" })
  expect(report(root, ["old.ts", "kept.ts"])).toEqual([
    `${SRC}/old.ts:1 has no @deprecated left; remove it from PENDING in scripts/check-deprecations.ts`,
  ])
})

test("11: a fix with no row on the page", () => {
  const fixes = 'export const fixes = {\n  "listed-id": () => 1,\n  "unlisted-id": () => 2,\n};\n'
  const root = tree({ "a.ts": call("listed-id"), "cli/migrate/deprecations.ts": fixes }, HEADER + row("listed-id"))
  expect(report(root)).toEqual([`${SRC}/cli/migrate/deprecations.ts:3 fix "unlisted-id" has no row in ${PAGE}`])
})
