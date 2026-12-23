import { existsSync, readFileSync } from "node:fs"
import { ADAPTER_NAMES, FIRST_PARTY_ADAPTERS, UNPUBLISHED_ADAPTERS } from "../packages/hamur/src/adapter/load.ts"

export interface Violation {
  file: string
  line: number
  detail: string
}

/** The texts that say which UI libraries Hamur runs; each names every published adapter. */
export const TEXTS = [
  "README.md",
  "AGENTS.md",
  "packages/hamur/README.md",
  "apps/web/app/pages/index.ts",
  "apps/web/hamur.config.ts",
  "plugins/hamur/skills/migrate/SKILL.md",
  ".coderabbit.yaml",
]

const published = FIRST_PARTY_ADAPTERS.filter((name) => !UNPUBLISHED_ADAPTERS.includes(name)).map(
  (name) => ADAPTER_NAMES[name],
)
const names = Object.values(ADAPTER_NAMES).map((name) => name.replace(/^plain /, ""))
const NAME = `(?:${[...new Set(names)].join("|")}|plain HTML)`
const LIST = new RegExp(`\\b${NAME}(?:(?:, and | and |, or | or |, )${NAME})+\\b`, "g")
const WORD = new RegExp(`\\b${NAME}\\b`, "g")
const shown = (name: string) => (name === "HTML" ? "plain HTML" : name)

/** Each list of three or more library names in `text`, with its line; a list of fewer names is a sentence about two libraries, not the list. */
export function librariesIn(text: string): Array<{ line: number; names: string[] }> {
  const found: Array<{ line: number; names: string[] }> = []
  text.split("\n").forEach((line, index) => {
    for (const match of line.matchAll(LIST)) {
      const listed = (match[0].match(WORD) ?? []).map(shown)
      if (listed.length >= 3) found.push({ line: index + 1, names: listed })
    }
  })
  return found
}

/** The README's UI section names the libraries of the UI kit, another product with its own list. */
const UI_KIT = /thin adapter for/

export function checkLibraries(root: string, texts: readonly string[] = TEXTS): Violation[] {
  const violations: Violation[] = []
  for (const file of texts) {
    const path = `${root}/${file}`
    if (!existsSync(path)) {
      violations.push({ file, line: 1, detail: "does not exist" })
      continue
    }
    const lines = readFileSync(path, "utf8").split("\n")
    for (const { line, names: listed } of librariesIn(lines.join("\n"))) {
      if (UI_KIT.test(lines[line - 1]!)) continue
      if (listed.length === published.length && published.every((name) => listed.includes(name))) continue
      violations.push({
        file,
        line,
        detail: `names ${listed.join(", ")}; the published adapters are ${published.join(", ")}`,
      })
    }
  }
  return violations
}

if (import.meta.main) {
  const violations = checkLibraries(process.cwd())
  for (const v of violations) console.error(`${v.file}:${v.line} ${v.detail}`)
  if (violations.length > 0) process.exit(1)
}
