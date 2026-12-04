import { existsSync, readdirSync, readFileSync } from "node:fs"
import { join } from "node:path"
import { documentedNames } from "./check-api-docs.ts"

export interface Violation {
  file: string
  line: number
  detail: string
}

const CONTENT = "apps/web/content"
const API_DIR = `${CONTENT}/14-api-reference`
const PAGE = /^15[\d.]*-migrating-.*\.md$/

/** A list of backticked names joined by commas, "and" or "or", then `from` and a backticked Hamur specifier: "`Link`, `useHead` from `@hamur/adapter-react`". */
const IMPORTED = /((?:`[^`]+`(?:,\s*|,?\s+(?:and|or)\s+))*`[^`]+`)\s+from\s+`((?:@hamur\/|hamur)[^`]*)`/g
const IDENTIFIER = /^([A-Za-z_$][\w$]*)(?:\(.*\))?$/

export interface NameUse {
  line: number
  row: string
  name: string
  from: string
}

/** The names a migration table's Hamur column says to import from a Hamur package. A table is one whose second column is headed "Hamur". */
export function migrationNames(markdown: string): NameUse[] {
  const uses: NameUse[] = []
  let header: string[] | undefined
  markdown.split("\n").forEach((text, index) => {
    if (!text.startsWith("|")) {
      header = undefined
      return
    }
    const cells = text
      .replace(/^\|/, "")
      .replace(/\|$/, "")
      .split(/(?<!\\)\|/)
      .map((cell) => cell.trim())
    if (!header) {
      header = cells
      return
    }
    if (/^:?-+:?$/.test(cells[0]!) || !(header[1] ?? "").startsWith("Hamur")) return
    for (const found of (cells[1] ?? "").matchAll(IMPORTED)) {
      for (const span of found[1]!.matchAll(/`([^`]+)`/g)) {
        const name = IDENTIFIER.exec(span[1]!)?.[1]
        if (name) uses.push({ line: index + 1, row: cells[0]!, name, from: found[2]! })
      }
    }
  })
  return uses
}

/** One violation per Hamur name of a migration table with no heading in the API reference. */
export function checkMigrationNames(root: string): Violation[] {
  const content = join(root, CONTENT)
  const api = join(root, API_DIR)
  if (!existsSync(content) || !existsSync(api)) return []
  const documented = new Set<string>()
  for (const file of readdirSync(api).filter((name) => name.endsWith(".md"))) {
    for (const name of documentedNames(readFileSync(join(api, file), "utf8"))) documented.add(name)
  }
  const violations: Violation[] = []
  for (const file of readdirSync(content)
    .filter((name) => PAGE.test(name))
    .sort()) {
    for (const use of migrationNames(readFileSync(join(content, file), "utf8"))) {
      if (!documented.has(use.name)) {
        violations.push({
          file: `${CONTENT}/${file}`,
          line: use.line,
          detail: `row \`${use.row}\` names \`${use.name}\` from \`${use.from}\`, which has no heading in ${API_DIR}/`,
        })
      }
    }
  }
  return violations
}

if (import.meta.main) {
  const violations = checkMigrationNames(process.cwd())
  for (const v of violations) console.error(`check:migration-names: ${v.file}:${v.line}: ${v.detail}`)
  if (violations.length > 0) process.exit(1)
}
