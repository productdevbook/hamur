import { afterAll, expect, test } from "bun:test"
import { mkdir, mkdtemp, rm, writeFile } from "node:fs/promises"
import { tmpdir } from "node:os"
import { dirname, join } from "node:path"
import { createApp } from "../../../../tests/utils/app.ts"
import { DIAGNOSTICS, DiagnosticError, diagnostic, diagnosticURL } from "../shared/diagnostics/index.ts"
import { loadRows, parseDiagnosticMessage, recordDiagnostic, toDiagnostic } from "./diagnostic.ts"
import { CliError } from "./types.ts"
import { ConfigError } from "../config/errors.ts"

const DEFINE_CONFIG = JSON.stringify(join(import.meta.dir, "../config/use.ts"))

test("parseDiagnosticMessage reads the location, the code and the text, and the URL must be the code's own", () => {
  const text = "import() with a computed specifier is not bundled"
  expect(parseDiagnosticMessage(diagnostic("HAMUR_W1218", text))).toEqual({ code: "HAMUR_W1218", text })
  expect(parseDiagnosticMessage(`app/pages/x.ts:3:14: ${diagnostic("HAMUR_W1218", text)}`)).toEqual({
    at: "app/pages/x.ts:3:14",
    code: "HAMUR_W1218",
    text,
  })
  expect(
    parseDiagnosticMessage(
      `app/pages/x.ts:3:14: ${diagnostic("HAMUR_W1218", text)}\n  3 | export const mata = 1;\n    |              ^`,
    ),
  ).toEqual({ at: "app/pages/x.ts:3:14", code: "HAMUR_W1218", text })
  expect(parseDiagnosticMessage(`HAMUR_W1218 ${text}; see ${diagnosticURL("HAMUR_W1227")}`)).toBeUndefined()
  expect(parseDiagnosticMessage(`HAMUR_W1218 ${text}; see https://example.com/errors/HAMUR_W1218`)).toBeUndefined()
  expect(parseDiagnosticMessage(`HAMUR_W9999 ${text}; see ${diagnosticURL("HAMUR_W1218")}`)).toBeUndefined()
  expect(parseDiagnosticMessage(text)).toBeUndefined()
})

test("a DiagnosticError gives its code, text, location, and its row's title, fix and page", () => {
  const error = new ConfigError("HAMUR_E0018", "Invalid config (hamur.config.ts):\n  x", { at: "hamur.config.ts:2:5" })
  expect(toDiagnostic(error, "/app")).toEqual({
    severity: "error",
    code: "HAMUR_E0018",
    title: DIAGNOSTICS.HAMUR_E0018.title,
    message: "Invalid config (hamur.config.ts):\n  x",
    file: "hamur.config.ts",
    line: 2,
    column: 5,
    fix: DIAGNOSTICS.HAMUR_E0018.fix,
    docs: diagnosticURL("HAMUR_E0018"),
  })
})

test("an absolute location is made relative to the root; a coded message in a plain Error is read", () => {
  const error = new Error(`/app/app/pages/a.tsx: ${diagnostic("HAMUR_W1218", "x")}`)
  expect(toDiagnostic(error, "/app")).toMatchObject({ severity: "error", code: "HAMUR_W1218", file: "app/pages/a.tsx" })
})

test("a message that starts with file:line:column is located; anything else is a bare error", () => {
  expect(toDiagnostic(new Error("app/a.ts:4:7: Expected ';'"), "/app")).toEqual({
    severity: "error",
    message: "Expected ';'",
    file: "app/a.ts",
    line: 4,
    column: 7,
  })
  expect(toDiagnostic("thrown text", "/app")).toEqual({ severity: "error", message: "thrown text" })
  expect(toDiagnostic(new CliError("HAMUR_E0233", 'Unknown command "x"'), "/app").title).toBe(
    "Hamur has no such command",
  )
})

test("a log record's level is its severity; one without a code names its logger", () => {
  const base = { time: 0, bindings: { name: "seo" } }
  expect(recordDiagnostic({ ...base, level: "warn", msg: "no code" }, "/app")).toEqual({
    severity: "warning",
    message: "no code",
    source: "seo",
  })
  expect(recordDiagnostic({ ...base, level: "fatal", msg: diagnostic("HAMUR_W1218", "x") }, "/app")).toMatchObject({
    severity: "error",
    code: "HAMUR_W1218",
  })
})

test("a coded error without a location takes the first file:line:column line of its text", () => {
  const error = new ConfigError(
    "HAMUR_E0014",
    "Cannot load hamur.config.ts:\nhamur.config.ts:1:17: Expected identifier\n  1 | export default {{{",
  )
  expect(toDiagnostic(error, "/app")).toMatchObject({
    code: "HAMUR_E0014",
    file: "hamur.config.ts",
    line: 1,
    column: 17,
  })
  expect(toDiagnostic(new ConfigError("HAMUR_E0014", "no place here"), "/app").file).toBeUndefined()
})

test("the leading code decides which `; see` ends the message, so a list of other coded lines stays inside the text", () => {
  const text = `Prerender failed for 2 routes:\n  /a: ${diagnostic("HAMUR_E0018", "bad")}\n  /b: boom`
  expect(parseDiagnosticMessage(diagnostic("HAMUR_W1213", text))).toEqual({ code: "HAMUR_W1213", text })
  expect(
    recordDiagnostic({ time: 0, bindings: {}, level: "warn", msg: diagnostic("HAMUR_W1213", text) }, "/app"),
  ).toMatchObject({
    code: "HAMUR_W1213",
    severity: "warning",
  })
})

const roots: string[] = []
afterAll(async () => {
  await Promise.all(roots.map((root) => rm(root, { recursive: true, force: true })))
})

async function withPackages(root: string, packages: Record<string, Record<string, string>>): Promise<void> {
  for (const [dir, files] of Object.entries(packages))
    for (const [file, text] of Object.entries(files)) {
      const path = join(root, "node_modules/@hamur", dir, file)
      await mkdir(dirname(path), { recursive: true })
      await writeFile(path, text)
    }
}

const tableEntry = (dir: string, rows: Record<string, { title: string; cause: string; fix: string }>) => ({
  "package.json": JSON.stringify({
    name: `@hamur/${dir}`,
    version: "1.0.0",
    type: "module",
    exports: { "./diagnostics": "./diagnostics.js" },
  }),
  "diagnostics.js": `export const DIAGNOSTICS = ${JSON.stringify(rows)}\n`,
})

test("a package code takes the title and fix of its package's own table; a package without the entry gives the code, the message and docs", async () => {
  const root = await mkdtemp(join(tmpdir(), "hamur-package-rows-"))
  roots.push(root)
  await withPackages(root, {
    alpine: tableEntry("alpine", {
      HAMUR_E5099: { title: "An Alpine test row", cause: "The test throws it.", fix: "Fix the Alpine test." },
    }),
    blob: {
      "package.json": JSON.stringify({
        name: "@hamur/blob",
        version: "1.0.0",
        type: "module",
        exports: { ".": "./index.js" },
      }),
      "index.js": "export {}\n",
    },
  })
  await loadRows(["HAMUR_E5099", "HAMUR_W5299", "HAMUR_E0018"], root)
  const error = new DiagnosticError({ code: "HAMUR_E5099", message: "Alpine broke at {place}" } as const, {
    place: "x",
  })
  expect(toDiagnostic(error, root)).toEqual({
    severity: "error",
    code: "HAMUR_E5099",
    title: "An Alpine test row",
    message: "Alpine broke at x",
    fix: "Fix the Alpine test.",
    docs: diagnosticURL("HAMUR_E5099"),
  })
  const line = diagnostic({ code: "HAMUR_W5299", message: "The blob test is slow" } as const, {})
  expect(recordDiagnostic({ time: 0, bindings: {}, level: "warn", msg: line }, root)).toEqual({
    severity: "warning",
    code: "HAMUR_W5299",
    message: "The blob test is slow",
    docs: diagnosticURL("HAMUR_W5299"),
  })
})

test("hamur build writes the fix of a package code from the package's own table", async () => {
  const app = await createApp(
    { "app/pages/index.ts": `export default () => "home";` },
    [
      'import { defineModule, DiagnosticError } from "hamur/kit"',
      "import { defineConfig } from " + DEFINE_CONFIG + "\nexport default defineConfig(() => ({",
      '  framework: "fake",',
      "  use: [",
      "    defineModule({",
      '      meta: { name: "css-test" },',
      "      setup() {",
      '        throw new DiagnosticError({ code: "HAMUR_E5498", message: "The css test module stops the build" } as const, {})',
      "      },",
      "    })(),",
      "  ],",
      "}))",
      "",
    ].join("\n"),
  )
  roots.push(app.root)
  await withPackages(app.root, {
    css: tableEntry("css", {
      HAMUR_E5498: { title: "A css test row", cause: "The test module throws it.", fix: "Remove the css test module." },
    }),
  })
  const proc = Bun.spawn(
    [process.execPath, join(import.meta.dir, "../../bin/hamur.ts"), "build", app.root, "--format", "text"],
    {
      stdout: "pipe",
      stderr: "pipe",
      env: { ...process.env, NO_COLOR: "1" },
    },
  )
  const [stderr, code] = await Promise.all([new Response(proc.stderr).text(), proc.exited])
  expect(code).toBe(1)
  expect(stderr).toContain(
    [
      "error: HAMUR_E5498 The css test module stops the build",
      "  fix: Remove the css test module.",
      `  see: ${diagnosticURL("HAMUR_E5498")}`,
    ].join("\n"),
  )
})

test("filesystem failures name the affected path and a recovery step", () => {
  for (const [code, action] of [
    ["EACCES", "permissions"],
    ["ENOSPC", "space"],
  ] as const) {
    const failure = Object.assign(new Error(code), { code, path: "/app/.hamur", syscall: "mkdir" })
    const found = toDiagnostic(failure, "/app")
    expect(found.file).toBe(".hamur")
    expect(found.fix).toContain(action)
  }
})
