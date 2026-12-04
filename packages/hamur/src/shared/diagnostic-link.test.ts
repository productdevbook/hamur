import { expect, test } from "bun:test"
import pkg from "../../package.json" with { type: "json" }
import { DOCS_URL, diagnostic, diagnosticURL } from "./diagnostic-link.ts"

test("DOCS_URL is hamur.docsURL of the core's package.json", () => {
  expect(DOCS_URL).toBe(pkg.hamur.docsURL)
})

test("a diagnostic reads <code> <text>; see <url>, the url the code's page", () => {
  expect(diagnosticURL("HAMUR_E0001")).toBe(`${pkg.hamur.docsURL}/errors/HAMUR_E0001`)
  expect(diagnostic("HAMUR_W1183", "x needs y")).toBe(
    `HAMUR_W1183 x needs y; see ${pkg.hamur.docsURL}/errors/HAMUR_W1183`,
  )
})

test("the client's formatter imports neither the table nor package.json at run time", async () => {
  const text = await Bun.file(new URL("./diagnostic-link.ts", import.meta.url)).text()
  expect(text.match(/^import .*$/gm)).toEqual(['import type { DiagnosticCode } from "./diagnostics.ts"'])
})
