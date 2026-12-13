import { describe, expect, test } from "bun:test"
import { readdirSync } from "node:fs"
import { mkdtemp, rm, writeFile } from "node:fs/promises"
import { tmpdir } from "node:os"
import { join } from "node:path"
import { fileURLToPath } from "node:url"
import pkg from "../../package.json" with { type: "json" }
import { DOCS_URL, DiagnosticError, diagnostic, diagnosticURL } from "./diagnostic-link.ts"
import {
  DIAGNOSTICS,
  DiagnosticError as TableDiagnosticError,
  diagnostic as tableDiagnostic,
} from "./diagnostics/index.ts"

test("DOCS_URL is hamur.docsURL of the core's package.json", () => {
  expect(DOCS_URL).toBe(pkg.hamur.docsURL)
})

test("a diagnostic reads <code> <text>; see <url>, the url the code's page", () => {
  expect(diagnosticURL("HAMUR_E0001")).toBe(`${pkg.hamur.docsURL}/errors/HAMUR_E0001`)
  expect(diagnostic("HAMUR_W1183", "x needs y")).toBe(
    `HAMUR_W1183 x needs y; see ${pkg.hamur.docsURL}/errors/HAMUR_W1183`,
  )
})

test("the table's diagnostic fills a row's message from its values, and writes the line from a text", () => {
  expect(tableDiagnostic("HAMUR_E5001", { show: "3" })).toBe("alpine.entrypoint must be a string (got 3)")
  expect(tableDiagnostic("HAMUR_E5002", { show: '"./a.ts"' })).toBe('alpine.entrypoint "./a.ts" does not exist')
  expect(tableDiagnostic("HAMUR_W1183", "x needs y")).toBe(diagnostic("HAMUR_W1183", "x needs y"))
})

test("the table's diagnostic names a value its row's message needs and was not given", () => {
  expect(() => tableDiagnostic("HAMUR_E5001", {} as never)).toThrow('diagnostic HAMUR_E5001 needs "show"')
  expect(() => tableDiagnostic("HAMUR_E0001", {} as never)).toThrow("diagnostic HAMUR_E0001 has no message")
})

test("the client's formatter imports neither the table nor package.json at run time", async () => {
  const text = await Bun.file(new URL("./diagnostic-link.ts", import.meta.url)).text()
  expect(text.match(/^import .*$/gm)).toEqual(['import type { DiagnosticCode } from "./diagnostics/index.ts"'])
})

const TABLE_BYTES = readdirSync(new URL("./diagnostics/", import.meta.url))
  .map((name) => Bun.file(new URL(`./diagnostics/${name}`, import.meta.url)).size)
  .reduce((sum, size) => sum + size, 0)
const ROWS: ReadonlyArray<{ title: string; cause: string }> = Object.values(DIAGNOSTICS)

async function bundle(
  from: string,
  define: Record<string, string> = {},
  minify = false,
  name = "DiagnosticError",
): Promise<string> {
  const dir = await mkdtemp(join(tmpdir(), "hamur-diagnostic-error-"))
  try {
    const entry = join(dir, "entry.ts")
    await writeFile(
      entry,
      `import { ${name} as Coded } from ${JSON.stringify(fileURLToPath(new URL(from, import.meta.url)))}\nexport const error = () => new Coded("HAMUR_E0001", "two adapters")\n`,
    )
    const result = await Bun.build({ entrypoints: [entry], target: "browser", format: "esm", define, minify })
    expect(result.success).toBe(true)
    return await result.outputs[0]!.text()
  } finally {
    await rm(dir, { recursive: true, force: true })
  }
}

describe("a client bundle that throws a DiagnosticError holds none of the table", () => {
  for (const [from, name] of [
    ["./diagnostic-link.ts", "DiagnosticError"],
    ["../adapter/index.ts", "DiagnosticError"],
    ["../runtime/env.ts", "EnvError"],
  ] as const)
    test(`${name} of ${from}`, async () => {
      const text = await bundle(from, {}, false, name)
      expect(ROWS.filter((row) => text.includes(row.title) || text.includes(row.cause))).toEqual([])
    })

  test("the class alone is under 2 KB unminified, where the table is over 100 KB", async () => {
    expect(TABLE_BYTES).toBeGreaterThan(100_000)
    expect(Buffer.byteLength(await bundle("./diagnostic-link.ts"))).toBeLessThan(2048)
  })
})

test("a DiagnosticError keeps the docs URL everywhere but a production client", async () => {
  const error = new DiagnosticError("HAMUR_E0001", "two adapters", { at: "app/x.ts" })
  expect(error.message).toBe(`app/x.ts: ${diagnostic("HAMUR_E0001", "two adapters")}`)
  expect({ code: error.code, text: error.text, at: error.at }).toEqual({
    code: "HAMUR_E0001",
    text: "two adapters",
    at: "app/x.ts",
  })
  expect(TableDiagnosticError).toBe(DiagnosticError)

  const production = await bundle(
    "./diagnostic-link.ts",
    { "import.meta.client": "true", "import.meta.dev": "false" },
    true,
  )
  expect(production.includes(DOCS_URL)).toBe(false)
  const dir = await mkdtemp(join(tmpdir(), "hamur-diagnostic-error-"))
  try {
    await writeFile(join(dir, "client.js"), production)
    const { error: make } = (await import(join(dir, "client.js"))) as { error: () => Error & { code: string } }
    expect({ message: make().message, code: make().code }).toEqual({
      message: "HAMUR_E0001 two adapters",
      code: "HAMUR_E0001",
    })
  } finally {
    await rm(dir, { recursive: true, force: true })
  }
})
