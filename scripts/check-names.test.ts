import { afterEach, expect, test } from "bun:test"
import { mkdtempSync, mkdirSync, rmSync, writeFileSync } from "node:fs"
import { tmpdir } from "node:os"
import { dirname, join } from "node:path"
import { findNames, isChecked } from "./check-names.ts"

const matches = (text: string, path = "src/a.ts") => findNames(path, text).map((f) => f.match)

test("a chapter and section is reported with the message of the check", () => {
  expect(findNames("src/a.ts", "// as 05 §6.4 says")).toEqual([
    {
      line: 1,
      match: "05 §6.4",
      message: '"05 §6.4" names a document readers cannot open; say what it says',
    },
  ])
})

test("a chapter named by a heading, a range and a dotted number is reported", () => {
  expect(matches("// 06 § Assets")).toEqual(["06 § Assets"])
  expect(matches("// 10 §1 – §6")).toEqual(["10 §1"])
  expect(matches("// 16.5 §2.3")).toEqual(["16.5 §2.3"])
})

test("a section sign on a line that names no standard is reported alone", () => {
  expect(matches("// see §4.5 above")).toEqual(["§"])
})

test("a section of a published standard is kept", () => {
  expect(matches("// RFC 9110 §12.5.3")).toEqual([])
  expect(matches("// OIDC Core §3.1.3.7")).toEqual([])
  expect(matches("// WCAG 2.2 §1.4.3")).toEqual([])
})

test("a number that is not a chapter before a section sign is not a chapter", () => {
  expect(matches("// RFC 9110 §12.5.3, 4 §2")).toEqual([])
  expect(matches("// version 1.05 §2 of RFC 7230")).toEqual([])
})

test("an item of three or four digits is reported with the message of the check", () => {
  expect(findNames("src/a.ts", "// C-319 adds it")).toEqual([
    { line: 1, match: "C-319", message: '"C-319" names an issue readers cannot open; say what it is about' },
  ])
  expect(matches("test('C-1946 · a key')")).toEqual(["C-1946"])
})

test("an item near miss is kept: two digits, five digits, a longer name and a word before the dash", () => {
  expect(matches("const x = 'C-12'")).toEqual([])
  expect(matches("const x = 'C-12345'")).toEqual([])
  expect(matches("const x = 'ABC-1234'")).toEqual([])
  expect(matches("const x = 'C-1234-x'")).toEqual([])
})

test("an SVG path with C-120 is not an item", () => {
  expect(matches('<path d="M10 10 C-120 5 20 30 40 50" />')).toEqual([])
  expect(matches("const d = 'M0 0C-120 5-30 60 7 8'")).toEqual([])
})

test("a decision from D10 to D199 and D3a to D3d is reported with the message of the check", () => {
  expect(findNames("src/a.ts", "// by D128")).toEqual([
    { line: 1, match: "D128", message: '"D128" names a decision readers cannot open; say the rule' },
  ])
  expect(matches("// D10 and D199")).toEqual(["D10", "D199"])
  expect(matches("// D3b, D19a")).toEqual(["D3b", "D19a"])
})

test("a decision near miss is kept: one digit, three digits above 199, a longer word, a colour and a path", () => {
  expect(matches("// D9 and D200 and D3e")).toEqual([])
  expect(matches("const x = ID128 + CD50x")).toEqual([])
  expect(matches("color: #D10;")).toEqual([])
  expect(matches('<path d="M0 0 D10 5" />')).toEqual([])
})

test("a bare issue number before a colon, a comma or a parenthesis is reported", () => {
  expect(findNames("src/a.ts", "test('#1943: a layer')")).toEqual([
    {
      line: 1,
      match: "#1943",
      message: '"#1943" names no repository; write owner/repo#1943 or say what it is about',
    },
  ])
  expect(matches("// fixed (#1949)")).toEqual(["#1949"])
  expect(matches("// (#1943, #1944)")).toEqual(["#1943", "#1944"])
})

test("an issue number near miss is kept: owner/repo#N, a colour, three digits and a bare mention", () => {
  expect(matches("// oven-sh/bun#1943: fixed")).toEqual([])
  expect(matches("const c = '#1234'")).toEqual([])
  expect(matches("color: #1234;")).toEqual([])
  expect(matches("// #123: short")).toEqual([])
  expect(matches("// issue #1943 is open")).toEqual([])
})

test("a file that says whose issue numbers it quotes keeps its bare numbers, and only then", () => {
  const titles = "// Issue numbers in this file are mui/base-ui's.\nit('opens on hover (#2222)')"
  expect(matches(titles)).toEqual([])
  expect(matches("// Issue numbers in this file are upstream's.\nit('opens on hover (#2222)')")).toEqual(["#2222"])
})

test("a home path in a generated file is reported and elsewhere is not", () => {
  const text = '{ "paths": ["/home/alice/app/.hamur/types"] }'
  expect(findNames("tests/fixtures/a/generated/tsconfig.json", text)).toEqual([
    {
      line: 1,
      match: "/home/",
      message: '"/home/…" is a path of one machine; run typegen in place',
    },
  ])
  expect(matches('"/Users/bob/x"', "generated/tsconfig.json")).toEqual(["/Users/"])
  expect(matches(text, "src/a.ts")).toEqual([])
})

test("each finding carries its line number", () => {
  expect(findNames("src/a.ts", "ok\n// C-319\nok\n// D47")).toMatchObject([{ line: 2 }, { line: 4 }])
})

test("the design, agent files, the changelog, private files, spikes, vendored files and the check itself are not read", () => {
  for (const path of [
    "docs/design/05.md",
    ".claude/agents/core-engineer.md",
    "CLAUDE.md",
    "CHANGELOG.md",
    "private/terms.ts",
    "spikes/a/b.ts",
    "packages/x/vendor/y.ts",
    "tests/ui-upstream/react/src/menu/Menu.test.tsx",
    "a/third_party/y.ts",
    "a/node_modules/y.js",
    "dist/y.min.js",
    "scripts/check-names.ts",
    "scripts/check-names.test.ts",
  ])
    expect(isChecked(path)).toBe(false)
  for (const path of [
    "AGENTS.md",
    "tests/a.test.ts",
    "scripts/check-paths.ts",
    "apps/web/content/a.md",
    "apps/ui/README.md",
    "scripts/ui/showcase-check.ts",
    "packages/ui-dom/src/a.ts",
  ])
    expect(isChecked(path)).toBe(true)
})

const roots: string[] = []

afterEach(() => {
  for (const root of roots.splice(0)) rmSync(root, { recursive: true, force: true })
})

function repo(files: Record<string, string | Uint8Array>): string {
  const root = mkdtempSync(join(tmpdir(), "hamur-names-"))
  roots.push(root)
  for (const [path, content] of Object.entries(files)) {
    mkdirSync(dirname(join(root, path)), { recursive: true })
    writeFileSync(join(root, path), content)
  }
  Bun.spawnSync(["git", "init", "-q"], { cwd: root })
  Bun.spawnSync(["git", "add", "."], { cwd: root })
  return root
}

const run = (cwd: string) =>
  Bun.spawnSync([process.execPath, join(import.meta.dir, "check-names.ts")], { cwd, stdout: "pipe", stderr: "pipe" })

test("a clean tree passes and prints how many files it read", () => {
  const root = repo({ "src/a.ts": "export const a = 1\n", "docs/design/x.md": "05 §6.4 C-319 D47\n" })
  const result = run(root)
  expect(result.exitCode).toBe(0)
  expect(result.stdout.toString().trim()).toBe("check:names: 1 files, no name a reader cannot open")
})

test("a tree with names exits 1 with one line per match", () => {
  const root = repo({
    "src/a.ts": "// C-319 and D47\nexport const a = 1\n",
    "src/b.ts": "// fine\n",
    "bin.dat": new Uint8Array([67, 45, 51, 49, 57, 0, 1]),
  })
  const result = run(root)
  expect(result.exitCode).toBe(1)
  expect(result.stderr.toString().trim().split("\n")).toEqual([
    'check:names: src/a.ts:1: "C-319" names an issue readers cannot open; say what it is about',
    'check:names: src/a.ts:1: "D47" names a decision readers cannot open; say the rule',
  ])
})

test("an old path is reported with the path that replaces it", () => {
  expect(findNames("src/a.ts", "see docs-site/content/a.md")).toEqual([
    {
      line: 1,
      match: "docs-site/",
      message: '"docs-site/" is an old path; it is "apps/web/"',
    },
  ])
  expect(findNames("src/a.ts", "cd playground/react")).toEqual([
    {
      line: 1,
      match: "playground/",
      message: '"playground/" is an old path; it is "apps/playground/"',
    },
  ])
  for (const dir of ["fixtures", "conformance", "utils", "browser"])
    expect(findNames("src/a.ts", `bun test/${dir}/a.ts`)).toEqual([
      {
        line: 1,
        match: `test/${dir}/`,
        message: `"test/${dir}/" is an old path; it is "tests/${dir}/"`,
      },
    ])
})

test("the new paths and the users' own folders are not old paths", () => {
  expect(matches("apps/web/content apps/playground/react tests/fixtures/a tests/utils/app.ts")).toEqual([])
  expect(matches("packages/adapter-react/src and packages/auth/test/fixtures/a.json")).toEqual([])
  expect(matches("an app's test/app.test.ts, test/helpers/a.ts and ./test/fixtures.ts")).toEqual([])
  expect(matches("a-test/fixtures/ and my.test/utils/ and src/test/browser/")).toEqual([])
})

test("an old path is reported once per occurrence on its line", () => {
  expect(matches("docs-site/a, docs-site/b and ../playground/x")).toEqual(["docs-site/", "docs-site/", "playground/"])
})

test("a link to another repository of productdevbook is reported with the name that replaces it", () => {
  expect(findNames("README.md", "[Hamur](https://github.com/productdevbook/example/issues/1)")).toEqual([
    {
      line: 1,
      match: "github.com/productdevbook/example",
      message: '"github.com/productdevbook/example" is an old name; it is "github.com/productdevbook/hamur"',
    },
  ])
  expect(matches("git clone git@github.com:productdevbook/example.git")).toEqual([
    "github.com:productdevbook/example.git",
  ])
  expect(matches("github.com/productdevbook/hamurx")).toEqual(["github.com/productdevbook/hamurx"])
})

test("the public repository and the editor extension are not old names", () => {
  expect(
    matches(
      "github.com/productdevbook/hamur, https://github.com/productdevbook/hamur.git, github.com/productdevbook/hamur/issues/1 and github.com/productdevbook/hamur-vscode",
    ),
  ).toEqual([])
})
