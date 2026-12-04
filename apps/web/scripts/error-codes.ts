import { join } from "node:path"
import { DIAGNOSTICS } from "../../../packages/hamur/src/shared/diagnostics.ts"
import { BLOCKS } from "../../../scripts/check-diagnostics.ts"
import { CORE_AREAS, digits, markdownTitle } from "../build/error-pages.ts"

const GUIDE = join(import.meta.dir, "../content/07-errors.md")
const HEADING = "## Error codes"

const cell = (title: string): string => markdownTitle(title).replaceAll("|", "\\|")

/** The last section of the errors guide: every row of the table of diagnostic codes, by block, each linked to its page. */
export function errorCodesSection(): string {
  const rows = Object.entries(DIAGNOSTICS).map(([code, row]) => ({ code, title: row.title, retired: "retired" in row }))
  const parts = [
    HEADING,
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
      `### ${name} (${digits(block.from)} – ${digits(block.to)})`,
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

/** The guide with its `## Error codes` section, the last one, replaced by the generated one. */
export function withErrorCodes(guide: string): string {
  const at = guide.indexOf(`\n${HEADING}\n`)
  const head = `${(at < 0 ? guide : guide.slice(0, at)).trimEnd()}\n`
  return `${head}\n${errorCodesSection()}`
}

if (import.meta.main) {
  const guide = await Bun.file(GUIDE).text()
  await Bun.write(GUIDE, withErrorCodes(guide))
  console.log(`${Object.keys(DIAGNOSTICS).length} codes -> ${GUIDE}`)
}
