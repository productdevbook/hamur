import { expect, test } from "bun:test"
import { DIAGNOSTICS, diagnostic, diagnosticURL } from "../shared/diagnostics/index.ts"
import { parseDiagnosticMessage, recordDiagnostic, toDiagnostic } from "./diagnostic.ts"
import { CliError } from "./types.ts"
import { ConfigError } from "../config/errors.ts"

test("parseDiagnosticMessage reads the location, the code and the text, and the URL must be the code's own", () => {
  const text = 'Unknown export "laod" in app/x.load.ts'
  expect(parseDiagnosticMessage(diagnostic("HAMUR_W1242", text))).toEqual({ code: "HAMUR_W1242", text })
  expect(parseDiagnosticMessage(`app/x.load.ts:3:14: ${diagnostic("HAMUR_W1242", text)}`)).toEqual({
    at: "app/x.load.ts:3:14",
    code: "HAMUR_W1242",
    text,
  })
  expect(
    parseDiagnosticMessage(
      `app/x.load.ts:3:14: ${diagnostic("HAMUR_W1242", text)}\n  3 | export const laod = 1;\n    |              ^`,
    ),
  ).toEqual({ at: "app/x.load.ts:3:14", code: "HAMUR_W1242", text })
  expect(parseDiagnosticMessage(`HAMUR_W1242 ${text}; see ${diagnosticURL("HAMUR_W1227")}`)).toBeUndefined()
  expect(parseDiagnosticMessage(`HAMUR_W1242 ${text}; see https://example.com/errors/HAMUR_W1242`)).toBeUndefined()
  expect(parseDiagnosticMessage(`HAMUR_W9999 ${text}; see ${diagnosticURL("HAMUR_W1242")}`)).toBeUndefined()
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
  const error = new Error(`/app/app/pages/a.tsx: ${diagnostic("HAMUR_W1242", "x")}`)
  expect(toDiagnostic(error, "/app")).toMatchObject({ severity: "error", code: "HAMUR_W1242", file: "app/pages/a.tsx" })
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
  expect(recordDiagnostic({ ...base, level: "fatal", msg: diagnostic("HAMUR_W1242", "x") }, "/app")).toMatchObject({
    severity: "error",
    code: "HAMUR_W1242",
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
