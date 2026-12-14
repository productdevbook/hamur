import { expect, test } from "bun:test"
import { readdir } from "node:fs/promises"
import { join } from "node:path"
import type { DiagnosticRow, DiagnosticText } from "../../packages/hamur/src/shared/diagnostics/index.ts"
import { diagnosticURL } from "../../packages/hamur/src/shared/diagnostic-link.ts"
import { DIAGNOSTICS, errorPage, markdownTitle } from "./build/error-pages.ts"
import { docsEntries, siteEntries } from "./build/docs-loader.ts"
import { ERROR_CODES_PAGE, errorCodesPage } from "./scripts/error-codes.ts"

const docsSite = import.meta.dir

test("the Error codes page is the one the script writes from the table; run `bun run error-codes` in apps/web when it is stale", async () => {
  expect((await Bun.file(ERROR_CODES_PAGE).text()) === errorCodesPage()).toBe(true)
})

test("every code has a page at the path of its link, with its code and title as the heading, and the Error codes page links each one", async () => {
  const entries = new Map((await siteEntries(docsSite)).map((entry) => [entry.path, entry]))
  const list = entries.get("/api-reference/error-codes")!.body
  for (const [code, row] of Object.entries(DIAGNOSTICS)) {
    const path = new URL(diagnosticURL(code as DiagnosticText["code"])).pathname
    const page = entries.get(path)
    expect(page === undefined ? `${code}: no page` : `${code}: page`).toBe(`${code}: page`)
    expect(page!.body.startsWith(`# ${code}: ${markdownTitle(row.title)}\n`)).toBe(true)
    expect(list).toContain(`[${code}](${path})`)
  }
})

test("a generated page gives the code, title, package and range, the messages, the cause and the fix, and no Message section where the row has none", () => {
  expect(errorPage("HAMUR_E0018")).toBe(
    [
      "# HAMUR_E0018: The config holds invalid values",
      "",
      "The config holds invalid values. Error `HAMUR_E0018` belongs to `hamur`, config, environment and command line (0001 – 0999).",
      "",
      "## Message",
      "",
      "```text",
      "HAMUR_E0018 Invalid config (<file>):\n<problems>",
      "```",
      "",
      "## Cause",
      "",
      DIAGNOSTICS.HAMUR_E0018!.cause,
      "",
      "## Fix",
      "",
      DIAGNOSTICS.HAMUR_E0018!.fix,
      "",
    ].join("\n"),
  )
  const rows = DIAGNOSTICS as Record<string, DiagnosticRow>
  const seo = rows.HAMUR_W6410!
  rows.HAMUR_W6410 = { title: seo.title, cause: seo.cause, fix: seo.fix }
  try {
    const page = errorPage("HAMUR_W6410")
    expect(page).toContain("Warning `HAMUR_W6410` belongs to `@hamur/seo` (6401 – 6500).")
    expect(page).not.toContain("## Message")
    expect(page).toContain(`## Cause\n\n${seo.cause}\n\n## Fix\n\n${seo.fix}\n`)
  } finally {
    rows.HAMUR_W6410 = seo
  }
  expect(errorPage("HAMUR_E0001", "## Fix\n\nA longer fix.\n")).toBe(
    "# HAMUR_E0001: More than one adapter is installed\n\nMore than one adapter is installed. Error `HAMUR_E0001` belongs to `hamur`, config, environment and command line (0001 – 0999).\n\n## Fix\n\nA longer fix.\n",
  )
})

test("a usage row's page says under its heading that the command exits with code 2, and no other page does", () => {
  for (const [code, row] of Object.entries(DIAGNOSTICS)) {
    const page = errorPage(code)
    const heading = `# ${code}: ${markdownTitle(row.title)}\n\nThe command exits with code 2.\n\n`
    expect(page.startsWith(heading), code).toBe("usage" in row)
  }
  expect(errorPage("HAMUR_E0236")).toContain("\n\nThe command exits with code 2.\n\n")
})

test("a file in content/errors replaces the generated body under the generated heading at its URL, and every other code's page is the generated one", async () => {
  const overrides = new Set(
    (await readdir(join(docsSite, "content/errors")))
      .filter((name) => name.endsWith(".md"))
      .map((name) => `/errors/${name.slice(0, -".md".length)}`),
  )
  const files = new Map((await docsEntries(docsSite)).map((entry) => [entry.path, entry]))
  for (const entry of await siteEntries(docsSite)) {
    if (!entry.path.startsWith("/errors/")) continue
    const code = entry.path.slice("/errors/".length)
    expect(
      `${code}: ${entry.body === errorPage(code, overrides.has(entry.path) ? files.get(entry.path)!.body : undefined)}`,
    ).toBe(`${code}: true`)
  }
})
