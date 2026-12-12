import { join } from "node:path"
import { DIAGNOSTICS } from "../../../packages/hamur/src/shared/diagnostics/index.ts"
import { BLOCKS } from "../../../scripts/check-diagnostics.ts"
import { CORE_AREAS, digits, markdownTitle } from "../build/error-pages.ts"

export const ERROR_CODES_PAGE = join(import.meta.dir, "../content/14-api-reference/error-codes.md")

const cell = (title: string): string => markdownTitle(title).replaceAll("|", "\\|")

/** The page that lists every row of the table of diagnostic codes, by block, each linked to its page. */
export function errorCodesPage(): string {
  const rows = Object.entries(DIAGNOSTICS).map(([code, row]) => ({ code, title: row.title, retired: "retired" in row }))
  const parts = [
    "# Error codes",
    "Every error and warning that Hamur writes for the app's config, files or command line has a code. The code starts the message and ends in a link to its page, `/errors/<code>`. A page gives the message, the cause and the fix. `HAMUR_E` is an error and `HAMUR_W` a warning. A code is never reused: one that nothing writes any more stays here, marked retired.",
  ]
  for (const block of BLOCKS) {
    const inBlock = rows.filter((row) => {
      const number = Number(row.code.slice("HAMUR_E".length))
      return number >= block.from && number <= block.to
    })
    if (inBlock.length === 0) continue
    const name = block.package === "hamur" ? CORE_AREAS[block.from]! : `@hamur/${block.package}`
    parts.push(
      `## ${name} (${digits(block.from)} – ${digits(block.to)})`,
      [
        "| Code | Title | Retired |",
        "| --- | --- | --- |",
        ...inBlock.map(
          (row) => `| [${row.code}](/errors/${row.code}) | ${cell(row.title)} | ${row.retired ? "retired" : ""} |`,
        ),
      ].join("\n"),
    )
  }
  return `${parts.join("\n\n")}\n`
}

if (import.meta.main) {
  await Bun.write(ERROR_CODES_PAGE, errorCodesPage())
  console.log(`${Object.keys(DIAGNOSTICS).length} codes -> ${ERROR_CODES_PAGE}`)
}
