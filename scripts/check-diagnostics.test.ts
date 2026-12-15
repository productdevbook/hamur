import { afterEach, expect, test } from "bun:test"
import { existsSync, mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from "node:fs"
import { tmpdir } from "node:os"
import { dirname, join } from "node:path"
import { PENDING_PACKAGES } from "../packages/hamur/src/shared/diagnostics/blocks.ts"
import {
  checkDiagnostics,
  checkPlainErrors,
  PAGES,
  plainCounts,
  plainThrows,
  readRows,
  textModule,
  writeTextModules,
} from "./check-diagnostics.ts"

const roots: string[] = []
const DIR = "packages/hamur/src/shared/diagnostics"
const TABLE = `${DIR}/config.ts`
const BUILD = `${DIR}/build.ts`

function table(rows: string[]): string {
  return `export const DIAGNOSTICS = {\n${rows.map((row) => `  ${row},`).join("\n")}\n} as const satisfies Record<string, DiagnosticRow>;\n`
}

function tree(files: Record<string, string>): string {
  const root = mkdtempSync(join(tmpdir(), "hamur-diagnostics-"))
  roots.push(root)
  for (const [path, content] of Object.entries(files)) {
    const full = join(root, path)
    mkdirSync(dirname(full), { recursive: true })
    writeFileSync(full, content)
  }
  return root
}

afterEach(() => {
  for (const root of roots.splice(0)) rmSync(root, { recursive: true, force: true })
})

const PENDING_ALL = [...PENDING_PACKAGES, "alpine", "auth", "i18n"]

const report = (root: string, pending: string[] = []) =>
  checkDiagnostics(root, pending, false, PENDING_ALL).map((v) => `${v.file}:${v.line} ${v.detail}`)

const TWO_ROWS = table([
  'HAMUR_E0001: { title: "More than one adapter is installed", cause: "The cause.", fix: "The fix." }',
  'HAMUR_E0002: { title: "No adapter is installed", cause: "The cause.", fix: "The fix." }',
])
const USES_BOTH = `throw new ConfigError("HAMUR_E0001", diagnostic("HAMUR_E0001", {}));\nthrow new ConfigError(\n  "HAMUR_E0002",\n  diagnostic("HAMUR_E0002", {}),\n);\n`

test("a table whose rows are all used, in order and with distinct titles, passes", () => {
  const root = tree({ [TABLE]: TWO_ROWS, "packages/hamur/src/config/a.ts": USES_BOTH })
  expect(report(root)).toEqual([])
})

test("a coded class thrown without a code literal fails", () => {
  const root = tree({
    [TABLE]: TWO_ROWS,
    "packages/hamur/src/config/a.ts": USES_BOTH,
    "packages/hamur/src/build/b.ts": `const code = pick();\nthrow new ScanError(code, "x");\nthrow new DiagnosticError(\`no code\`);\n`,
    "packages/hamur/src/build/b.test.ts": `throw new ScanError("no code");\n`,
  })
  expect(report(root)).toEqual([
    "packages/hamur/src/build/b.ts:2 new ScanError() needs a code literal as its first argument, so this check can read it",
    "packages/hamur/src/build/b.ts:3 new DiagnosticError() needs a code literal as its first argument, so this check can read it",
  ])
})

test("requireApp is read at its call site and its definition is not a call", () => {
  const root = tree({
    [TABLE]: TWO_ROWS,
    "packages/hamur/src/config/a.ts": USES_BOTH,
    "packages/hamur/src/adapter/require-app.ts": `export function requireApp(name: string, code: DiagnosticCode): never {\n  throw new DiagnosticError(code, name);\n}\n`,
    "packages/adapter-x/src/a.ts": `requireApp("useA", "HAMUR_E0001");\nrequireApp(name, code);\nrequireApp(name, "HAMUR_W0001");\nrequireApp(name, "HAMUR_E0099");\n`,
  })
  const details = report(root)
  expect(details).toContain(
    "packages/adapter-x/src/a.ts:2 requireApp() needs a code literal as its second argument, so this check can read it",
  )
  expect(details).toContain(
    'packages/adapter-x/src/a.ts:3 "HAMUR_W0001" is a warning code; an error takes a HAMUR_E code',
  )
  expect(details.some((d) => d.includes("HAMUR_E0099"))).toBe(true)
  expect(details.some((d) => d.includes("require-app.ts"))).toBe(false)
})

test("two codes with one title fail, whatever the case", () => {
  const root = tree({
    [TABLE]: table([
      'HAMUR_E0001: { title: "More than one adapter is installed", cause: "The cause.", fix: "The fix." }',
      'HAMUR_E0002: { title: "More than one Adapter is installed", cause: "The cause.", fix: "The fix." }',
    ]),
    "packages/hamur/src/config/a.ts": USES_BOTH,
  })
  expect(report(root)).toEqual([
    `${TABLE}:3 "HAMUR_E0002" has the same title as "HAMUR_E0001" (line 2); one problem has one code`,
  ])
})

test("a gap in a block fails, so a deleted row shows", () => {
  const root = tree({
    [TABLE]: table([
      'HAMUR_E0001: { title: "One", cause: "The cause.", fix: "The fix." }',
      'HAMUR_E0003: { title: "Three", cause: "The cause.", fix: "The fix." }',
    ]),
    [BUILD]: table(['HAMUR_E1002: { title: "Scan", cause: "The cause.", fix: "The fix." }']),
    "packages/hamur/src/config/a.ts": `new ConfigError("HAMUR_E0001", "a");\nnew ConfigError("HAMUR_E0003", "b");\nnew ScanError("HAMUR_E1002", "c");\n`,
  })
  expect(report(root)).toEqual([
    `${BUILD}:2 "HAMUR_E1002" breaks the order of its block; its first code is HAMUR_E1001`,
    `${TABLE}:3 "HAMUR_E0003" breaks the order of its block; the next code after "HAMUR_E0001" is HAMUR_E0002`,
  ])
})

test("a retired row stays in the table, keeps its place and is used by nothing", () => {
  const root = tree({
    [TABLE]: table([
      'HAMUR_E0001: { title: "One", cause: "The cause.", fix: "The fix.", retired: true }',
      'HAMUR_W0002: { title: "Two", cause: "The cause.", fix: "The fix." }',
    ]),
    "packages/hamur/src/build/a.ts": `logger.warn(diagnostic("HAMUR_W0002", "x"));\n`,
  })
  expect(report(root)).toEqual([])
})

test("usage marks an error; on a warning it fails", () => {
  const root = tree({
    [TABLE]: table([
      'HAMUR_E0001: { title: "One", usage: true, cause: "The cause.", fix: "The fix." }',
      'HAMUR_W0002: { title: "Two", usage: true, cause: "The cause.", fix: "The fix." }',
    ]),
    "packages/hamur/src/cli/a.ts": `new CliError("HAMUR_E0001", "a");\nlogger.warn(diagnostic("HAMUR_W0002", "x"));\n`,
  })
  expect(report(root)).toEqual([`${TABLE}:3 "HAMUR_W0002" is a warning; usage is for errors`])
})

test("a warning written through diagnostic() without a code literal fails", () => {
  const root = tree({
    [TABLE]: table(['HAMUR_W0001: { title: "One", cause: "The cause.", fix: "The fix." }']),
    "packages/hamur/src/build/a.ts": `logger.warn(diagnostic("HAMUR_W0001", "x"));\nlogger.warn(diagnostic(code, "y"));\nlogger.warn(\n  diagnostic(\n    "HAMUR_W0001",\n    "z",\n  ),\n);\n`,
  })
  expect(report(root)).toEqual([
    "packages/hamur/src/build/a.ts:2 diagnostic() needs a code literal as its first argument, so this check can read it",
  ])
})

test("a code outside the table, retired, of another package's block, of the wrong letter or of the wrong form fails", () => {
  const root = tree({
    [TABLE]: table([
      'HAMUR_E0001: { title: "One", cause: "The cause.", fix: "The fix.", retired: true }',
      'HAMUR_W0002: { title: "Two", cause: "The cause.", fix: "The fix." }',
      'HAMUR_E0003: { title: "Three", cause: "The cause.", fix: "The fix." }',
    ]),
    [`${DIR}/i18n.ts`]: table(['HAMUR_E5801: { title: "I18n", cause: "The cause.", fix: "The fix." }']),
    "packages/hamur/src/build/a.ts": [
      `new ScanError("HAMUR_E0001", "a");`,
      `new ScanError("HAMUR_W0002", "b");`,
      `diagnostic("HAMUR_E0003", "c");`,
      `new ScanError("HAMUR_E0009", "d");`,
      `const key = "HAMUR_E12"; const env = "HAMUR_KEY";`,
      `new ScanError("HAMUR_E5801", "e");`,
    ].join("\n"),
    "packages/i18n/src/b.ts": `new DiagnosticError("HAMUR_E0003", "f");\nnew DiagnosticError("HAMUR_E5801", "g");\n`,
  })
  expect(report(root)).toEqual([
    `packages/hamur/src/build/a.ts:5 "HAMUR_E12" is not HAMUR_E or HAMUR_W and four digits`,
    `packages/hamur/src/build/a.ts:2 "HAMUR_W0002" is a warning code; an error takes a HAMUR_E code`,
    `packages/hamur/src/build/a.ts:3 diagnostic("HAMUR_E0003", …) writes a warning; give it a HAMUR_W code, or throw a DiagnosticError`,
    `packages/hamur/src/build/a.ts:1 "HAMUR_E0001" is retired; give this message a new code`,
    `packages/hamur/src/build/a.ts:4 "HAMUR_E0009" is not in ${DIR}/`,
    `packages/hamur/src/build/a.ts:6 "HAMUR_E5801" is outside the numbers of hamur (0001 – 3999)`,
    `packages/i18n/src/b.ts:1 "HAMUR_E0003" is outside the numbers of i18n (5801 – 5900)`,
  ])
})

test("an unused row fails until it is retired", () => {
  const root = tree({ [TABLE]: TWO_ROWS, "packages/hamur/src/config/a.ts": `new ConfigError("HAMUR_E0001", "a");\n` })
  expect(report(root)).toEqual([`${TABLE}:3 "HAMUR_E0002" is used nowhere; set retired: true`])
})

test("a plain Error in src/config, src/scan or src/cli fails unless its file is pending", () => {
  const root = tree({
    [TABLE]: TWO_ROWS,
    "packages/hamur/src/config/a.ts": USES_BOTH,
    "packages/hamur/src/scan/b.ts": `throw new Error("x");\n`,
    "packages/hamur/src/cli/c.ts": `throw new Error("y");\n`,
    "packages/hamur/src/build/d.ts": `throw new Error("a fault in Hamur");\n`,
  })
  expect(report(root)).toEqual([
    "packages/hamur/src/cli/c.ts:1 a plain Error in src/cli/; throw CliError with a code",
    "packages/hamur/src/scan/b.ts:1 a plain Error in src/scan/; throw ScanError with a code",
  ])
  expect(report(root, ["scan/b.ts", "cli/c.ts", "config/a.ts", "config/gone.ts"])).toEqual([
    "packages/hamur/src/config/a.ts:1 has no plain Error left; remove it from PENDING in scripts/check-diagnostics.ts",
    "packages/hamur/src/config/gone.ts:1 does not exist; remove it from PENDING in scripts/check-diagnostics.ts",
  ])
})

const withPages = (root: string) => checkDiagnostics(root).map((v) => `${v.file}:${v.line} ${v.detail}`)

test("an override names a code of the table and has no heading of its own; a code with no override passes", () => {
  const root = tree({
    [TABLE]: TWO_ROWS,
    "packages/hamur/src/config/a.ts": USES_BOTH,
    [`${PAGES}/HAMUR_E0001.md`]: "## Cause\n\nA longer cause.\n",
    [`${PAGES}/HAMUR_E0002.md`]: "# HAMUR_E0002: No adapter is installed\n\n## Cause\n",
    [`${PAGES}/HAMUR_E0009.md`]: "## Fix\n",
  })
  expect(withPages(root)).toEqual([
    `${PAGES}/HAMUR_E0002.md:1 ${PAGES}/HAMUR_E0002.md starts with its own heading; the heading is generated from the title`,
    `${PAGES}/HAMUR_E0009.md:1 ${PAGES}/HAMUR_E0009.md has no row in ${DIR}/`,
  ])
})

test("a cause or a fix that is missing, empty, over two lines or starts a heading, list or fence fails", () => {
  const rows = [
    'HAMUR_E0001: { title: "One", fix: "The fix." }',
    'HAMUR_E0002: { title: "Two", cause: "The cause.", fix: " " }',
    'HAMUR_E0003: { title: "Three", cause: "First line.\\nSecond line.", fix: "# Fix" }',
    'HAMUR_E0004: { title: "Four", cause: "- a list", fix: "1. a list" }',
    'HAMUR_E0005: { title: "Five", cause: "```ts", fix: "The fix, which is #1 and - fine." }',
  ]
  const root = tree({
    [TABLE]: table(rows),
    "packages/hamur/src/config/a.ts": rows.map((_, at) => `new ConfigError("HAMUR_E000${at + 1}", "x");`).join("\n"),
  })
  expect(report(root)).toEqual([
    `${TABLE}:2 "HAMUR_E0001" has no cause`,
    `${TABLE}:3 "HAMUR_E0002" has no fix`,
    `${TABLE}:4 "HAMUR_E0003" has no cause`,
    `${TABLE}:4 "HAMUR_E0003" has no fix`,
    `${TABLE}:5 "HAMUR_E0004" has no cause`,
    `${TABLE}:5 "HAMUR_E0004" has no fix`,
    `${TABLE}:6 "HAMUR_E0005" has no cause`,
  ])
})

test("a cause that repeats the title, or a fix that repeats the cause, fails whatever its case and punctuation", () => {
  const root = tree({
    [TABLE]: table([
      'HAMUR_E0001: { title: "meta.path is not a literal string", cause: "`meta.path` is not a literal string.", fix: "Write a string literal." }',
      'HAMUR_E0002: { title: "Two", cause: "Set `framework`.", fix: "set framework" }',
    ]),
    "packages/hamur/src/config/a.ts": USES_BOTH,
  })
  expect(report(root)).toEqual([
    `${TABLE}:2 "HAMUR_E0001" has a cause that repeats its title`,
    `${TABLE}:3 "HAMUR_E0002" has a fix that repeats its cause`,
  ])
})

test("a row over several lines is read by its fields, whatever its strings hold", () => {
  const rows = [
    "export const DIAGNOSTICS = {",
    "  HAMUR_E0001: {",
    '    title: "One",',
    '    message: "a {{ b: 1 }}, title: \\"x\\"",',
    '    cause: "Set `{ fix: 1 }` or `retired: true` here.",',
    '    fix: "Write { title: \\"Two\\" }.",',
    "  },",
    "  HAMUR_E0002: {",
    '    title: "Two",',
    '    cause: "The cause.",',
    "  },",
    "} as const satisfies Record<string, DiagnosticRow>;",
    "",
  ].join("\n")
  const root = tree({ [TABLE]: rows, "packages/hamur/src/config/a.ts": USES_BOTH })
  expect(report(root)).toEqual([`${TABLE}:8 "HAMUR_E0002" has no fix`])
})

test("a string or template literal that repeats a row's message fails; diagnostic() with values passes with an error code", () => {
  const root = tree({
    [TABLE]: table([
      'HAMUR_E0001: { title: "One", message: "Cannot find the layer \\"{entry}\\" from {from}", cause: "The cause.", fix: "The fix." }',
      'HAMUR_E0002: { title: "Two", message: "No adapter found", cause: "The cause.", fix: "The fix." }',
    ]),
    "packages/hamur/src/config/a.ts": [
      'throw new ConfigError("HAMUR_E0001", diagnostic("HAMUR_E0001", { entry, from }))',
      'throw new ConfigError("HAMUR_E0001", `Cannot find the layer "${entry}" from ${f(`${a}`)}`)',
      "throw new ConfigError(\"HAMUR_E0002\", 'No adapter found')",
      'const other = `Cannot find the layer "${entry}"`',
      "// No adapter found",
      "",
    ].join("\n"),
  })
  expect(report(root)).toEqual([
    'packages/hamur/src/config/a.ts:2 repeats the text of HAMUR_E0001; call diagnostic("HAMUR_E0001", { … })',
    'packages/hamur/src/config/a.ts:3 repeats the text of HAMUR_E0002; call diagnostic("HAMUR_E0002", { … })',
    "packages/hamur/src/config/a.ts:2 HAMUR_E0001 has its message in packages/hamur/src/shared/diagnostics/config.ts; pass its values, not a text",
    "packages/hamur/src/config/a.ts:3 HAMUR_E0002 has its message in packages/hamur/src/shared/diagnostics/config.ts; pass its values, not a text",
  ])
})

test("a brace in a row's message outside a {name} placeholder fails", () => {
  const root = tree({
    [TABLE]: table([
      'HAMUR_E0001: { title: "One", message: "expected { key: {name} }", cause: "The cause.", fix: "The fix." }',
      'HAMUR_E0002: { title: "Two", message: "{a} and {b}", cause: "The cause.", fix: "The fix." }',
    ]),
    "packages/hamur/src/config/a.ts": USES_BOTH,
  })
  expect(report(root)).toEqual([
    `${TABLE}:2 "HAMUR_E0001" has a "{" or "}" in its message outside a {name} placeholder; write a literal one as {{ or }}`,
  ])
})

test("a literal brace in a message is {{ or }}, and a literal repeating it matches one brace", () => {
  const root = tree({
    [TABLE]: table([
      'HAMUR_E0001: { title: "One", message: "expected {{ key: {name} }}", cause: "The cause.", fix: "The fix." }',
      'HAMUR_E0002: { title: "Two", message: "No adapter found", cause: "The cause.", fix: "The fix." }',
    ]),
    "packages/hamur/src/config/a.ts": `${USES_BOTH}const shown = \`expected { key: \${name} }\`\n`,
  })
  expect(report(root)).toEqual([
    'packages/hamur/src/config/a.ts:6 repeats the text of HAMUR_E0001; call diagnostic("HAMUR_E0001", { … })',
  ])
})

const CLIENT = `${DIR}/client.ts`
const text = (code: string) => `${DIR}/client/${code}.ts`
const E3001 = textModule("HAMUR_E3001", "No route named {name}")
const W3002 = textModule("HAMUR_W3002", "payload type {name} has no reviver")
const TEXT_ROWS = table([
  'HAMUR_E3001: { title: "One", message: "No route named {name}", cause: "The cause.", fix: "The fix." }',
  'HAMUR_W3002: { title: "Two", message: "payload type {name} has no reviver", cause: "The cause.", fix: "The fix." }',
])

test("a source may import the text module of a row, which holds exactly the row's message", () => {
  const root = tree({
    [CLIENT]: TEXT_ROWS,
    [text("HAMUR_E3001")]: E3001,
    [text("HAMUR_W3002")]: W3002,
    "packages/hamur/src/app/a.ts": [
      'import { HAMUR_E3001 } from "../shared/diagnostics/client/HAMUR_E3001.ts"',
      'import { HAMUR_W3002 } from "hamur/diagnostics/client/HAMUR_W3002"',
      "throw new DiagnosticError(HAMUR_E3001, { name })",
      "warn(diagnostic(HAMUR_W3002, { name }))",
      "const text = `No route named ${name}`",
      "",
    ].join("\n"),
  })
  expect(report(root)).toEqual([
    'packages/hamur/src/app/a.ts:5 repeats the text of HAMUR_E3001; call diagnostic("HAMUR_E3001", { … })',
  ])
})

test("a text module that is missing, differs, is imported by no file or has no message in its row fails", () => {
  const root = tree({
    [CLIENT]: table([
      'HAMUR_E3001: { title: "One", message: "No route named {name}", cause: "The cause.", fix: "The fix." }',
      'HAMUR_W3002: { title: "Two", message: "payload type {name} has no reviver", cause: "The cause.", fix: "The fix." }',
      'HAMUR_E3003: { title: "Three", cause: "The cause.", fix: "The fix." }',
      'HAMUR_E3004: { title: "Four", message: "Four", cause: "The cause.", fix: "The fix." }',
    ]),
    [text("HAMUR_W3002")]: textModule("HAMUR_W3002", "an older text {name}"),
    [text("HAMUR_E3004")]: textModule("HAMUR_E3004", "Four"),
    "packages/hamur/src/app/a.ts": [
      'import { HAMUR_E3001 } from "../shared/diagnostics/client/HAMUR_E3001.ts"',
      'import { HAMUR_W3002 } from "../shared/diagnostics/client/HAMUR_W3002.ts"',
      'import { HAMUR_E3003 } from "../shared/diagnostics/client/HAMUR_E3003.ts"',
      'import { HAMUR_E3004 } from "../shared/diagnostics/server/HAMUR_E3004.ts"',
      "use(HAMUR_E3001, HAMUR_W3002, HAMUR_E3003, HAMUR_E3004)",
      "",
    ].join("\n"),
  })
  expect(report(root)).toEqual([
    `packages/hamur/src/app/a.ts:3 HAMUR_E3003 is imported, but its row has no message`,
    `packages/hamur/src/app/a.ts:4 HAMUR_E3004 is imported from server, but its row is in ${CLIENT}`,
    `${text("HAMUR_E3001")}:1 is missing; run bun scripts/check-diagnostics.ts --write`,
    `${text("HAMUR_W3002")}:1 differs from the message of its row; run bun scripts/check-diagnostics.ts --write`,
    `${text("HAMUR_E3004")}:1 is imported by no file, or its row has no message; run bun scripts/check-diagnostics.ts --write`,
  ])
})

test("a row whose message names an identifier fails", () => {
  const root = tree({
    [CLIENT]: table(['HAMUR_E3001: { title: "One", message: HAMUR_E3001, cause: "The cause.", fix: "The fix." }']),
    "packages/hamur/src/app/a.ts": 'use("HAMUR_E3001")\n',
  })
  expect(report(root)).toEqual([`${CLIENT}:2 "HAMUR_E3001" has message: HAMUR_E3001; a row's message is a string`])
})

test("a constant is a use; an error constant written as a warning, a warning thrown and a text for a constant's row fail", () => {
  const root = tree({
    [CLIENT]: table([
      'HAMUR_E3001: { title: "One", message: "One {name}", cause: "The cause.", fix: "The fix." }',
      'HAMUR_W3002: { title: "Two", message: "Two", cause: "The cause.", fix: "The fix." }',
      'HAMUR_E3003: { title: "Three", cause: "The cause.", fix: "The fix." }',
    ]),
    [text("HAMUR_E3001")]: textModule("HAMUR_E3001", "One {name}"),
    [text("HAMUR_W3002")]: textModule("HAMUR_W3002", "Two"),
    "packages/hamur/src/app/a.ts": [
      'import { HAMUR_E3001 } from "../shared/diagnostics/client/HAMUR_E3001.ts"',
      'import { HAMUR_W3002 } from "../shared/diagnostics/client/HAMUR_W3002.ts"',
      "warn(diagnostic(HAMUR_E3001, { name }))",
      "throw new DiagnosticError(HAMUR_W3002, {})",
      'throw new DiagnosticError("HAMUR_E3001", `One ${name}!`)',
      'warn(diagnostic("HAMUR_W3002", text))',
      'throw new DiagnosticError("HAMUR_E3003", "Three")',
      'requireApp("useA", HAMUR_E3009)',
      "",
    ].join("\n"),
  })
  expect(report(root)).toEqual([
    'packages/hamur/src/app/a.ts:4 "HAMUR_W3002" is a warning code; an error takes a HAMUR_E code',
    "packages/hamur/src/app/a.ts:5 HAMUR_E3001 has its message in packages/hamur/src/shared/diagnostics/client.ts; pass its values, not a text",
    "packages/hamur/src/app/a.ts:3 diagnostic(HAMUR_E3001, …) writes a warning; give it a HAMUR_W code, or throw new DiagnosticError(HAMUR_E3001, { … })",
    "packages/hamur/src/app/a.ts:6 HAMUR_W3002 has its message in packages/hamur/src/shared/diagnostics/client.ts; pass its values, not a text",
    `packages/hamur/src/app/a.ts:8 "HAMUR_E3009" is not in ${DIR}/`,
  ])
})

test("a text module is written as the formatter leaves it: the quote that escapes fewer, a long message on its own line", () => {
  expect(textModule("HAMUR_E3001", "One {name}")).toBe(
    'export const HAMUR_E3001 = {\n  code: "HAMUR_E3001",\n  message: "One {name}",\n} as const\n',
  )
  expect(textModule("HAMUR_E3001", 'The "url" is not a URL, or the driver\'s is\nwrong')).toContain(
    "  message: 'The \"url\" is not a URL, or the driver\\'s is\\nwrong',\n",
  )
  expect(textModule("HAMUR_E3001", 'A "quoted" word, and \\ a backslash')).toContain(
    "  message: 'A \"quoted\" word, and \\\\ a backslash',\n",
  )
  const long = "x".repeat(120)
  expect(textModule("HAMUR_E3001", long)).toContain(`  message:\n    "${long}",\n`)
})

test("a file of src/server imports the block's text module, and no other file does", () => {
  const SERVER = "packages/hamur/src/server/a.ts"
  const root = tree({
    [CLIENT]: TEXT_ROWS,
    [`${DIR}/texts/client.ts`]: [E3001, W3002].join("\n"),
    [SERVER]: [
      'import { HAMUR_E3001, HAMUR_W3002 } from "../shared/diagnostics/texts/client.ts"',
      "throw new DiagnosticError(HAMUR_E3001, { name })",
      "warn(diagnostic(HAMUR_W3002, { name }))",
      "",
    ].join("\n"),
    "packages/hamur/src/server/b.ts": [
      'import { HAMUR_E3001 } from "../shared/diagnostics/client/HAMUR_E3001.ts"',
      "throw new DiagnosticError(HAMUR_E3001, { name })",
      "",
    ].join("\n"),
    [text("HAMUR_E3001")]: E3001,
    "packages/hamur/src/app/a.ts": [
      'import { HAMUR_W3002 } from "../shared/diagnostics/texts/client.ts"',
      "warn(diagnostic(HAMUR_W3002, { name }))",
      "",
    ].join("\n"),
    "packages/hamur/src/app/a.test.ts": [
      'import { HAMUR_E3001 } from "../shared/diagnostics/texts/client.ts"',
      "use(HAMUR_E3001)",
      "",
    ].join("\n"),
  })
  expect(report(root)).toEqual([
    "packages/hamur/src/app/a.ts:1 HAMUR_W3002 is imported from texts/client, which only a file of src/server imports",
    "packages/hamur/src/server/b.ts:1 HAMUR_E3001 is imported from its own module; a file of src/server imports texts/client",
  ])
})

test("a block's text module holds the codes its files import, sorted, and a missing or stale one fails", () => {
  const files = {
    [CLIENT]: TEXT_ROWS,
    "packages/hamur/src/server/a.ts": [
      'import { HAMUR_W3002, HAMUR_E3001 } from "../shared/diagnostics/texts/client.ts"',
      "use(HAMUR_E3001, HAMUR_W3002)",
      "",
    ].join("\n"),
  }
  expect(report(tree(files))).toEqual([
    `${DIR}/texts/client.ts:1 is missing; run bun scripts/check-diagnostics.ts --write`,
  ])
  expect(report(tree({ ...files, [`${DIR}/texts/client.ts`]: [E3001, W3002].join("\n") }))).toEqual([])
  expect(report(tree({ ...files, [`${DIR}/texts/client.ts`]: E3001 }))).toEqual([
    `${DIR}/texts/client.ts:1 differs from the message of its row; run bun scripts/check-diagnostics.ts --write`,
  ])
  expect(
    report(
      tree({ ...files, [`${DIR}/texts/server.ts`]: E3001, [`${DIR}/texts/client.ts`]: [E3001, W3002].join("\n") }),
    ),
  ).toEqual([
    `${DIR}/texts/server.ts:1 is imported by no file, or its row has no message; run bun scripts/check-diagnostics.ts --write`,
  ])
})

test("a published code keeps its module and its name in the entry of its block, and the entry of a joined file exports all of it", () => {
  const files = {
    [CLIENT]: TEXT_ROWS,
    [`${DIR}/core.ts`]: 'import { DIAGNOSTICS as client } from "./client.ts"\nexport const CORE = join(client)\n',
    "scripts/diagnostic-text-exports.json": '{ "client": ["HAMUR_E3001"] }\n',
    "packages/hamur/src/app/a.ts": 'use("HAMUR_E3001", "HAMUR_W3002")\n',
  }
  const root = tree(files)
  expect(report(root)).toEqual([
    `${text("HAMUR_E3001")}:1 is missing; run bun scripts/check-diagnostics.ts --write`,
    `${DIR}/entries/client.ts:1 is missing; run bun scripts/check-diagnostics.ts --write`,
    `${DIR}/entries/core.ts:1 is missing; run bun scripts/check-diagnostics.ts --write`,
  ])
  expect(writeTextModules(root)).toEqual([text("HAMUR_E3001"), `${DIR}/entries/client.ts`, `${DIR}/entries/core.ts`])
  expect(readFileSync(join(root, `${DIR}/entries/client.ts`), "utf8")).toBe(
    'export { DIAGNOSTICS } from "../client.ts"\nexport { HAMUR_E3001 } from "../client/HAMUR_E3001.ts"\n',
  )
  expect(readFileSync(join(root, `${DIR}/entries/core.ts`), "utf8")).toBe('export * from "../core.ts"\n')
  expect(report(root)).toEqual([])
  expect(writeTextModules(root)).toEqual([])
})

test("a published code whose row is gone or has no message fails", () => {
  const root = tree({
    [CLIENT]: table(['HAMUR_E3001: { title: "One", cause: "The cause.", fix: "The fix." }']),
    "scripts/diagnostic-text-exports.json": '{ "client": ["HAMUR_E3001", "HAMUR_E3009"] }\n',
    "packages/hamur/src/app/a.ts": 'use("HAMUR_E3001")\n',
    [`${DIR}/entries/client.ts`]: 'export { DIAGNOSTICS } from "../client.ts"\n',
  })
  expect(report(root)).toEqual([
    "scripts/diagnostic-text-exports.json:1 HAMUR_E3001 is published from client, but has no row with a message there; a release does not remove a module",
    "scripts/diagnostic-text-exports.json:1 HAMUR_E3009 is published from client, but has no row with a message there; a release does not remove a module",
  ])
})

test("--write's function writes the text modules the sources import and removes the ones they do not", () => {
  const root = tree({
    [CLIENT]: TEXT_ROWS,
    [text("HAMUR_W3002")]: "stale\n",
    [text("HAMUR_E3004")]: "unused\n",
    "packages/hamur/src/app/a.ts": [
      'import { HAMUR_E3001 } from "../shared/diagnostics/client/HAMUR_E3001.ts"',
      'import { HAMUR_W3002 } from "../shared/diagnostics/client/HAMUR_W3002.ts"',
      "use(HAMUR_E3001, HAMUR_W3002)",
      "",
    ].join("\n"),
  })
  expect(writeTextModules(root)).toEqual([text("HAMUR_E3001"), text("HAMUR_W3002"), text("HAMUR_E3004")])
  expect(readFileSync(join(root, text("HAMUR_E3001")), "utf8")).toBe(E3001)
  expect(readFileSync(join(root, text("HAMUR_W3002")), "utf8")).toBe(W3002)
  expect(existsSync(join(root, text("HAMUR_E3004")))).toBe(false)
  expect(writeTextModules(root)).toEqual([])
  expect(report(root)).toEqual([])
})

test("the tree passes", () => {
  expect(checkDiagnostics(join(import.meta.dir, ".."))).toEqual([])
})

const plainReport = (root: string, list: Parameters<typeof checkPlainErrors>[1]) =>
  checkPlainErrors(root, list).map((v) => `${v.file}:${v.line} ${v.detail}`)

const THROWS = `throw new Error("one")\nthrow new TypeError(\`two \${x}\`, { cause })\n// throw new Error("comment")\nconst s = "throw new Error('string')"\nthrow new RangeError(a + b)\n`

test("a plain throw reads its class, line and message as written", () => {
  const root = tree({
    "packages/a/src/x.ts": THROWS,
    "packages/a/src/x.test.ts": `throw new Error("test")\n`,
    "packages/a/src/Y.svelte": `<script>\nthrow new Error("in a component")\n</script>\n`,
  })
  expect(plainThrows(root)).toEqual([
    { file: "packages/a/src/Y.svelte", line: 2, class: "Error", message: "in a component" },
    { file: "packages/a/src/x.ts", line: 1, class: "Error", message: "one" },
    { file: "packages/a/src/x.ts", line: 2, class: "TypeError", message: "`two ${x}`" },
    { file: "packages/a/src/x.ts", line: 5, class: "RangeError", message: "a + b" },
  ])
})

test("listed plain throws pass, and a new one fails with its place", () => {
  const root = tree({ "packages/a/src/x.ts": `throw new Error("one")\nthrow new Error("two")\n` })
  const list = { "packages/a/src/x.ts": [{ message: "one", reason: "fault" as const }] }
  expect(plainReport(root, list)).toEqual([
    "packages/a/src/x.ts:2 a plain Error: throw a coded error, or list it in scripts/plain-errors/a.json with its reason",
  ])
})

test("a listed throw that is gone fails, and one message listed once covers one throw", () => {
  const root = tree({ "packages/a/src/x.ts": `throw new Error("one")\nthrow new Error("one")\n` })
  const entry = { message: "one", reason: "fault" as const }
  expect(plainReport(root, { "packages/a/src/x.ts": [entry, entry], "packages/a/src/gone.ts": [entry] })).toEqual([
    'packages/a/src/gone.ts:1 "one" is listed but not thrown',
  ])
  expect(plainReport(root, { "packages/a/src/x.ts": [entry] })).toEqual([
    "packages/a/src/x.ts:2 a plain Error: throw a coded error, or list it in scripts/plain-errors/a.json with its reason",
  ])
})

test("a reason outside the three fails, and unreviewed is not one", () => {
  const root = tree({ "packages/a/src/x.ts": `throw new Error("one")\n` })
  const list = { "packages/a/src/x.ts": [{ message: "one", reason: "later" as never }] }
  expect(plainReport(root, list)).toEqual([
    'scripts/plain-errors/a.json:1 packages/a/src/x.ts: "one" has reason "later"; use fault, protocol, rethrow',
  ])
  expect(plainReport(root, { "packages/a/src/x.ts": [{ message: "one", reason: "unreviewed" as never }] })).toEqual([
    'scripts/plain-errors/a.json:1 packages/a/src/x.ts: "one" has reason "unreviewed"; use fault, protocol, rethrow',
  ])
})

test("the counts group by package and reason", () => {
  expect(
    plainCounts({
      "packages/hamur/src/a.ts": [
        { message: "a", reason: "protocol" },
        { message: "b", reason: "fault" },
      ],
      "packages/db/src/a.ts": [{ message: "c", reason: "rethrow" }],
    }),
  ).toEqual(["db: 1 (rethrow 1)", "hamur: 2 (fault 1, protocol 1)"])
})

test("a code defined in two files fails, and so does a row outside the block of its file", () => {
  const row = (code: string, title: string) => `${code}: { title: "${title}", cause: "The cause.", fix: "The fix." }`
  const root = tree({
    [TABLE]: table([row("HAMUR_E0001", "One"), row("HAMUR_E2001", "Two")]),
    [BUILD]: table([row("HAMUR_E1001", "Three"), row("HAMUR_E2001", "Four")]),
    [`${DIR}/server.ts`]: table([row("HAMUR_E2001", "Five")]),
    [`${DIR}/notes.ts`]: table([row("HAMUR_E2002", "Six")]),
    "packages/hamur/src/config/a.ts": 'new ConfigError("HAMUR_E0001", "a");',
    "packages/hamur/src/build/a.ts": 'new ScanError("HAMUR_E1001", "a");',
    "packages/hamur/src/server/a.ts": 'new DiagnosticError("HAMUR_E2001", "a");',
  })
  expect(report(root)).toEqual([
    `${DIR}/notes.ts:1 is no block of BLOCKS; name the file after its block`,
    `${TABLE}:3 HAMUR_E2001 is also defined in ${BUILD}:3`,
    `${DIR}/server.ts:2 HAMUR_E2001 is also defined in ${BUILD}:3`,
    `${BUILD}:3 HAMUR_E2001 is outside 1001 – 1999`,
    `${TABLE}:3 HAMUR_E2001 is outside 0001 – 0999`,
  ])
})

const ALPINE = "packages/alpine/src/diagnostics.ts"
const alpineText = (code: string) => `packages/alpine/src/diagnostics/${code}.ts`
const WITHOUT_ALPINE = PENDING_ALL.filter((name) => name !== "alpine")
const ALPINE_ROWS = table([
  'HAMUR_E5001: { title: "Alpine one", message: "{name} broke", cause: "The cause.", fix: "The fix." }',
  'HAMUR_W5002: { title: "Alpine two", message: "{name} is slow", cause: "The cause.", fix: "The fix." }',
])
const moved = (root: string, pendingPackages: readonly string[] = WITHOUT_ALPINE) =>
  checkDiagnostics(root, [], false, pendingPackages).map((v) => `${v.file}:${v.line} ${v.detail}`)

test("a moved package's table holds its rows, a source imports the module of its code, and the compat block may repeat a row", () => {
  const root = tree({
    [`${DIR}/alpine.ts`]: ALPINE_ROWS,
    [ALPINE]: ALPINE_ROWS,
    [alpineText("HAMUR_E5001")]: textModule("HAMUR_E5001", "{name} broke"),
    [alpineText("HAMUR_W5002")]: textModule("HAMUR_W5002", "{name} is slow"),
    "packages/alpine/src/a.ts": [
      'import { HAMUR_E5001 } from "./diagnostics/HAMUR_E5001.ts"',
      "throw new DiagnosticError(HAMUR_E5001, { name })",
      "",
    ].join("\n"),
    "packages/alpine/src/deep/b.ts": [
      'import { HAMUR_W5002 } from "../diagnostics/HAMUR_W5002.ts"',
      "warn(diagnostic(HAMUR_W5002, { name }))",
      "",
    ].join("\n"),
  })
  expect(moved(root)).toEqual([])
  const { rows, compat } = readRows(root, WITHOUT_ALPINE)
  expect(rows.map((row) => [row.code, row.file, row.package])).toEqual([
    ["HAMUR_E5001", ALPINE, "alpine"],
    ["HAMUR_W5002", ALPINE, "alpine"],
  ])
  expect(compat.map((row) => [row.code, row.file, row.package])).toEqual([
    ["HAMUR_E5001", `${DIR}/alpine.ts`, "alpine"],
    ["HAMUR_W5002", `${DIR}/alpine.ts`, "alpine"],
  ])
  expect(readRows(root, PENDING_ALL).rows.map((row) => row.file)).toEqual([`${DIR}/alpine.ts`, `${DIR}/alpine.ts`])
})

test("a row whose message is one placeholder is refused", () => {
  const rows = table(['HAMUR_E5001: { title: "Alpine one", message: "{text}", cause: "The cause.", fix: "The fix." }'])
  const root = tree({
    [`${DIR}/alpine.ts`]: rows,
    [ALPINE]: rows,
    [alpineText("HAMUR_E5001")]: textModule("HAMUR_E5001", "{text}"),
    "packages/alpine/src/a.ts": [
      'import { HAMUR_E5001 } from "./diagnostics/HAMUR_E5001.ts"',
      "throw new DiagnosticError(HAMUR_E5001, { text: `${name} takes an object` })",
      "",
    ].join("\n"),
  })
  expect(moved(root).map((line) => line.replace(/^\S+:\d+ /, ""))).toEqual([
    '"HAMUR_E5001" has a message that is one placeholder; write the message',
  ])
})

test("a package's text is repeated only in its own sources", () => {
  const rows = table([
    'HAMUR_E5001: { title: "Alpine one", message: "{name} takes an object", cause: "The cause.", fix: "The fix." }',
  ])
  const root = tree({
    [`${DIR}/alpine.ts`]: rows,
    [ALPINE]: rows,
    [alpineText("HAMUR_E5001")]: textModule("HAMUR_E5001", "{name} takes an object"),
    "packages/alpine/src/a.ts": [
      'import { HAMUR_E5001 } from "./diagnostics/HAMUR_E5001.ts"',
      "throw new DiagnosticError(HAMUR_E5001, { name })",
      "",
    ].join("\n"),
    "packages/hamur/src/other.ts": "export const text = `${name} takes an object`\n",
  })
  expect(moved(root)).toEqual([])
})

test("a moved package without a table, a code written as a string, an import of hamur/diagnostics or of its own table, and another package's code fail", () => {
  const root = tree({
    [`${DIR}/alpine.ts`]: ALPINE_ROWS,
    [`${DIR}/auth.ts`]: table(['HAMUR_E5101: { title: "Auth one", cause: "The cause.", fix: "The fix." }']),
    "packages/auth/src/a.ts": 'throw new DiagnosticError("HAMUR_E5101", "x")\n',
    "packages/alpine/src/a.ts": [
      'import { HAMUR_E5001 } from "hamur/diagnostics/alpine/HAMUR_E5001"',
      'import { DIAGNOSTICS } from "./diagnostics.ts"',
      'import table from "@hamur/alpine/diagnostics"',
      'throw new DiagnosticError("HAMUR_E5001", { name })',
      'warn(diagnostic("HAMUR_W5002", { name }))',
      'requireApp("useAlpine", "HAMUR_E5001")',
      'use("HAMUR_E5101")',
      "",
    ].join("\n"),
  })
  expect(checkDiagnostics(root, [], false, WITHOUT_ALPINE)).toContainEqual({
    file: "packages/alpine",
    line: 0,
    detail: "@hamur/alpine writes HAMUR_E5001 and has no src/diagnostics.ts",
  })
  expect(moved(root)).toEqual([
    `${DIR}/alpine.ts:2 "HAMUR_E5001" is not in ${ALPINE}; a package's row is never removed`,
    `${DIR}/alpine.ts:3 "HAMUR_W5002" is not in ${ALPINE}; a package's row is never removed`,
    "packages/alpine/src/a.ts:1 imports hamur/diagnostics/alpine/HAMUR_E5001; a package imports its own src/diagnostics/HAMUR_E5001.ts",
    "packages/alpine/src/a.ts:2 imports src/diagnostics.ts, the table of @hamur/alpine; import the module of the code, src/diagnostics/<code>.ts",
    "packages/alpine/src/a.ts:3 imports src/diagnostics.ts, the table of @hamur/alpine; import the module of the code, src/diagnostics/<code>.ts",
    'packages/alpine/src/a.ts:4 writes "HAMUR_E5001" as a code; import HAMUR_E5001 from src/diagnostics/HAMUR_E5001.ts and pass it',
    'packages/alpine/src/a.ts:6 writes "HAMUR_E5001" as a code; import HAMUR_E5001 from src/diagnostics/HAMUR_E5001.ts and pass it',
    'packages/alpine/src/a.ts:5 writes "HAMUR_W5002" as a code; import HAMUR_W5002 from src/diagnostics/HAMUR_W5002.ts and pass it',
    `packages/alpine/src/a.ts:4 "HAMUR_E5001" is not in ${ALPINE}`,
    `packages/alpine/src/a.ts:5 "HAMUR_W5002" is not in ${ALPINE}`,
    `packages/alpine/src/a.ts:6 "HAMUR_E5001" is not in ${ALPINE}`,
    "packages/alpine/src/a.ts:7 HAMUR_E5101 is a code of @hamur/auth (5101 – 5200); a package writes the codes of its own block",
    `packages/alpine/src/a.ts:1 "HAMUR_E5001" is not in ${ALPINE}`,
    "packages/alpine:0 @hamur/alpine writes HAMUR_E5001 and has no src/diagnostics.ts",
  ])
})

test("a file of hamur that imports a compat block fails; a test may", () => {
  const root = tree({
    [`${DIR}/alpine.ts`]: ALPINE_ROWS,
    [`${DIR}/alpine/HAMUR_E5001.ts`]: textModule("HAMUR_E5001", "{name} broke"),
    "packages/hamur/src/app/a.ts": [
      'import { HAMUR_E5001 } from "../shared/diagnostics/alpine/HAMUR_E5001.ts"',
      'import { DIAGNOSTICS } from "hamur/diagnostics/alpine"',
      'import { HAMUR_E3001 } from "../shared/diagnostics/client/HAMUR_E3001.ts"',
      "",
    ].join("\n"),
    "packages/hamur/src/app/a.test.ts": 'import { HAMUR_E5001 } from "../shared/diagnostics/alpine/HAMUR_E5001.ts"\n',
    "packages/alpine/src/a.ts": 'warn(diagnostic("HAMUR_W5002", { name }))\n',
  })
  const found = report(root).filter((line) => line.includes("compat block"))
  expect(found).toEqual([
    "packages/hamur/src/app/a.ts:1 imports shared/diagnostics/alpine, a compat block; hamur's own code writes the codes of config, build, server and client",
    "packages/hamur/src/app/a.ts:2 imports shared/diagnostics/alpine, a compat block; hamur's own code writes the codes of config, build, server and client",
  ])
})

test("a compat block's code may also be in its package's table and nowhere else", () => {
  const row = (code: string, title: string) => `${code}: { title: "${title}", cause: "The cause.", fix: "The fix." }`
  const root = tree({
    [`${DIR}/alpine.ts`]: table([row("HAMUR_E5001", "One"), row("HAMUR_E0001", "Two")]),
    [ALPINE]: table([row("HAMUR_E5001", "One")]),
    [TABLE]: table([row("HAMUR_E0001", "Two")]),
    "packages/hamur/src/config/a.ts": 'new ConfigError("HAMUR_E0001", "a");',
    "packages/alpine/src/a.ts": 'use("HAMUR_E5001")\n',
  })
  expect(moved(root)).toEqual([`${DIR}/alpine.ts:3 HAMUR_E0001 is also defined in ${TABLE}:2`])
})

test("PENDING_PACKAGES names packages of PACKAGE_BLOCKS that have no table yet", () => {
  const root = tree({
    [`${DIR}/alpine.ts`]: ALPINE_ROWS,
    [ALPINE]: ALPINE_ROWS,
    "packages/alpine/src/a.ts": 'use("HAMUR_E5001", "HAMUR_W5002")\n',
  })
  expect(moved(root, [...PENDING_ALL, "nope"])).toEqual([
    `${ALPINE}:1 is the table of @hamur/alpine; remove "alpine" from PENDING_PACKAGES in ${DIR}/blocks.ts`,
    `${DIR}/blocks.ts:1 "nope" is no package of PACKAGE_BLOCKS; remove it from PENDING_PACKAGES in ${DIR}/blocks.ts`,
  ])
})

test("a row of a package's table outside its block fails", () => {
  const root = tree({
    [ALPINE]: table(['HAMUR_E5101: { title: "Auth one", cause: "The cause.", fix: "The fix." }']),
    "packages/alpine/src/a.ts": 'use("HAMUR_E5101")\n',
  })
  expect(moved(root)).toContain(`${ALPINE}:2 HAMUR_E5101 is outside 5001 – 5100`)
})

test("--write writes a moved package's modules in the package, removes its stale ones, and keeps hamur's published module from the compat block", () => {
  const root = tree({
    [`${DIR}/alpine.ts`]: ALPINE_ROWS,
    [ALPINE]: ALPINE_ROWS,
    [alpineText("HAMUR_W5002")]: "stale\n",
    [alpineText("HAMUR_E5009")]: "unused\n",
    "scripts/diagnostic-text-exports.json": '{ "alpine": ["HAMUR_E5001"] }\n',
    "packages/alpine/src/a.ts": [
      'import { HAMUR_E5001 } from "./diagnostics/HAMUR_E5001.ts"',
      'import { HAMUR_W5002 } from "./diagnostics/HAMUR_W5002"',
      "use(HAMUR_E5001, HAMUR_W5002)",
      "",
    ].join("\n"),
  })
  expect(moved(root)).toEqual([
    `${alpineText("HAMUR_E5001")}:1 is missing; run bun scripts/check-diagnostics.ts --write`,
    `${alpineText("HAMUR_W5002")}:1 differs from the message of its row; run bun scripts/check-diagnostics.ts --write`,
    `${DIR}/alpine/HAMUR_E5001.ts:1 is missing; run bun scripts/check-diagnostics.ts --write`,
    `${DIR}/entries/alpine.ts:1 is missing; run bun scripts/check-diagnostics.ts --write`,
    `${alpineText("HAMUR_E5009")}:1 is imported by no file, or its row has no message; run bun scripts/check-diagnostics.ts --write`,
  ])
  expect(writeTextModules(root, WITHOUT_ALPINE)).toEqual([
    `${DIR}/alpine/HAMUR_E5001.ts`,
    `${DIR}/entries/alpine.ts`,
    alpineText("HAMUR_E5001"),
    alpineText("HAMUR_W5002"),
    alpineText("HAMUR_E5009"),
  ])
  expect(readFileSync(join(root, alpineText("HAMUR_E5001")), "utf8")).toBe(textModule("HAMUR_E5001", "{name} broke"))
  expect(readFileSync(join(root, `${DIR}/alpine/HAMUR_E5001.ts`), "utf8")).toBe(
    textModule("HAMUR_E5001", "{name} broke"),
  )
  expect(existsSync(join(root, alpineText("HAMUR_E5009")))).toBe(false)
  expect(moved(root)).toEqual([])
  expect(writeTextModules(root, WITHOUT_ALPINE)).toEqual([])
})

test("the plain-error list matches the tree", () => {
  expect(checkPlainErrors(join(import.meta.dir, ".."))).toEqual([])
})
