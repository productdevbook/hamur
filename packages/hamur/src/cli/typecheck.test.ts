import { describe, expect, test } from "bun:test"
import { realpathSync } from "node:fs"
import { mkdtemp, rm, symlink } from "node:fs/promises"
import { tmpdir } from "node:os"
import { join, relative } from "node:path"
import { createOutput, type Io } from "./output.ts"
import { detectReader, type OutputFormat } from "./reader.ts"
import { queryWarnings, readErrorLine, report, type TypecheckResult } from "./typecheck.ts"

describe("queryWarnings", () => {
  const text = [
    "// 2 queries checked, 1 skipped",
    "declare function check<Named, Read>(): void",
    "// skipped server/a.ts:3:9: a subquery in the from clause",
    "// server/todos.ts:41:30",
    '// the query does not select done, which Row<"todos"> names',
    "// the query selects total, which the named row does not have",
    'check<Row<"todos">, { id: number; total: number }>()',
    "// server/todos.ts:50:12",
    'check<Row<"todos">, { id: number }>()',
  ].join("\n")

  test("the place the comment above the call names, a warning for each message line under it", () => {
    expect(queryWarnings(text, 7, "/app")).toMatchObject([
      {
        severity: "warning",
        code: "HAMUR_W1360",
        file: "server/todos.ts",
        line: 41,
        column: 30,
        message: 'the query does not select done, which Row<"todos"> names',
      },
      { code: "HAMUR_W1360", line: 41, message: "the query selects total, which the named row does not have" },
    ])
  })

  test("a call with no message line says the row differs; a line that is no call has no place", () => {
    expect(queryWarnings(text, 9, "/app")).toMatchObject([
      { line: 50, column: 12, message: "the row the query returns differs from the type it names" },
    ])
    expect(queryWarnings(text, 2, "/app")).toEqual([])
  })
})

describe("readErrorLine", () => {
  test("tsc and vue-tsc: file, line, column, code and message", () => {
    expect(
      readErrorLine("app/pages/a.tsx(1,7): error TS2322: Type 'string' is not assignable to type 'number'.", "tsc"),
    ).toEqual({
      severity: "error",
      code: "TS2322",
      message: "Type 'string' is not assignable to type 'number'.",
      file: "app/pages/a.tsx",
      line: 1,
      column: 7,
      source: "tsc",
    })
    expect(readErrorLine("app/App.vue(3,9): error TS2304: Cannot find name 'x'.", "vue-tsc")).toMatchObject({
      code: "TS2304",
      file: "app/App.vue",
      source: "vue-tsc",
    })
  })

  test("a file the checker prints from the real path of a symlinked root is named from the root as given", async () => {
    const real = realpathSync(await mkdtemp(join(tmpdir(), "hamur-typecheck-real-")))
    const link = `${real}-link`
    await symlink(real, link)
    try {
      const printed = relative(real, join(link, "app/pages/a.tsx"))
      expect(readErrorLine(`${printed}(1,7): error TS2322: wrong`, "tsc", link)).toMatchObject({
        file: "app/pages/a.tsx",
      })
    } finally {
      await rm(link, { force: true })
      await rm(real, { recursive: true, force: true })
    }
  })

  test("svelte-check's rewritten line has no code", () => {
    expect(readErrorLine("app/pages/a.svelte(4,2): error: Type 'string' is not assignable", "svelte-check")).toEqual({
      severity: "error",
      message: "Type 'string' is not assignable",
      file: "app/pages/a.svelte",
      line: 4,
      column: 2,
      source: "svelte-check",
    })
  })

  test("ngc's file:line:col - error NG<n> form", () => {
    expect(readErrorLine("app/a.component.html:2:5 - error NG8001: 'x-y' is not a known element", "ngc")).toEqual({
      severity: "error",
      code: "NG8001",
      message: "'x-y' is not a known element",
      file: "app/a.component.html",
      line: 2,
      column: 5,
      source: "ngc",
    })
  })

  test("ngc also prints TS codes in its file:line:col form", () => {
    expect(readErrorLine("src/app/a.component.ts:3:5 - error TS2322: wrong", "ngc")).toMatchObject({
      code: "TS2322",
      file: "src/app/a.component.ts",
      line: 3,
      column: 5,
    })
  })

  test("a message with line breaks, as svelte-check's machine output gives it, parses whole", () => {
    expect(readErrorLine("app/a.svelte(4,2): error: first\n  second", "svelte-check")).toMatchObject({
      message: "first\n  second",
      file: "app/a.svelte",
      line: 4,
      column: 2,
    })
  })

  test("a counted line with no position is a diagnostic with its code and no location; an absolute file is relative to the root", () => {
    expect(readErrorLine("error TS5083: Cannot read file '/x/tsconfig.json'.", "tsc")).toEqual({
      severity: "error",
      code: "TS5083",
      message: "Cannot read file '/x/tsconfig.json'.",
      source: "tsc",
    })
    expect(readErrorLine("/work/site/app/a.ts(1,1): error TS1: m", "tsc", "/work/site").file).toBe("app/a.ts")
  })
})

describe("report", () => {
  const result: TypecheckResult = {
    errors: 3,
    code: 2,
    checkers: ["tsc"],
    output: [
      "app/a.ts(1,7): error TS2322: wrong",
      "  Type 'string' is not assignable to type 'number'.",
      "app/b.ts(2,3): error TS2304: Cannot find name 'y'.",
      "error TS18003: No inputs were found",
    ],
    diagnostics: [
      {
        severity: "error",
        code: "TS2322",
        message: "wrong\n  Type 'string' is not assignable to type 'number'.",
        file: "app/a.ts",
        line: 1,
        column: 7,
        source: "tsc",
      },
      {
        severity: "error",
        code: "TS2304",
        message: "Cannot find name 'y'.",
        file: "app/b.ts",
        line: 2,
        column: 3,
        source: "tsc",
      },
    ],
  }

  function written(format: OutputFormat) {
    const stdout: string[] = []
    const stderr: string[] = []
    const io: Io = { out: (line) => void stdout.push(line), err: (line) => void stderr.push(line), env: {} }
    const out = createOutput({
      argv: ["typecheck"],
      command: "typecheck",
      io,
      detection: detectReader({ env: {}, stdin: {}, stdout: {}, stderr: {} }),
      format,
    })
    out.found("typecheck", ".")
    const code = report(result, out)
    out.end(code)
    return { code, stdout, stderr }
  }

  test("json: two diagnostics with their position, the typed result, the raw lines as lines", () => {
    const { code, stdout } = written("json")
    const document = JSON.parse(stdout.join("\n"))
    expect(code).toBe(1)
    expect(document.counts).toEqual({ errors: 2, warnings: 0 })
    expect(
      (document.diagnostics as Array<{ code: string; file: string; line: number; column: number }>).map((d) => [
        d.code,
        d.file,
        d.line,
        d.column,
      ]),
    ).toEqual([
      ["TS2322", "app/a.ts", 1, 7],
      ["TS2304", "app/b.ts", 2, 3],
    ])
    expect(document.result).toEqual({ checkers: ["tsc"], errors: 3, checkerExitCode: 2 })
  })

  test("github: one ::error per diagnostic", () => {
    const { stderr } = written("github")
    expect(stderr.filter((line) => line.startsWith("::error"))).toEqual([
      "::error title=TS2322,file=app/a.ts,line=1,col=7::wrong%0A  Type 'string' is not assignable to type 'number'.",
      "::error title=TS2304,file=app/b.ts,line=2,col=3::Cannot find name 'y'.",
    ])
  })

  test("agent: the verdict names the checker and counts, one finding per diagnostic", () => {
    const { stdout } = written("agent")
    expect(stdout[0]).toBe("hamur typecheck: failed. 2 errors. Checked with tsc.")
    expect(stdout.filter((line) => line.startsWith("error "))).toHaveLength(2)
  })

  test("text: the raw lines then Type errors: <n>", () => {
    const { stdout } = written("text")
    expect(stdout).toEqual([...result.output, "Type errors: 3"])
  })
})
