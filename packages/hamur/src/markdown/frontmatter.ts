import { DiagnosticError } from "../shared/diagnostic-link.ts"
import { HAMUR_E1301 } from "../shared/diagnostics/build/HAMUR_E1301.ts"
import { HAMUR_E1317 } from "../shared/diagnostics/build/HAMUR_E1317.ts"
export interface SplitFrontmatter {
  frontmatter: Record<string, unknown>
  /** The source with the frontmatter lines blanked, so line numbers stay those of the file. */
  body: string
}

const ALIAS = /(?:^|(?<=[\s,[{:-]))\*([^\s,[\]{}]+)/gm

export function at(file: string | undefined, line: number): string {
  return file ? `${file}:${line}: ` : `line ${line}: `
}

/** The `at` option of a message that starts with a location prefix ending in `: `. */
export const atOf = (prefix: string): { at?: string } => (prefix === "" ? {} : { at: prefix.slice(0, -2) })

/** A first line of exactly `---` opens frontmatter up to the next line of exactly `---`. */
export function splitFrontmatter(
  source: string,
  parseYaml: (text: string) => unknown,
  file?: string,
): SplitFrontmatter {
  const text = source.startsWith("﻿") ? source.slice(1) : source
  const lines = text.split(/\r?\n/)
  if (lines[0] !== "---") return { frontmatter: {}, body: text }
  const close = lines.indexOf("---", 1)
  if (close === -1)
    throw new DiagnosticError(HAMUR_E1317, { problem: "is not closed by a --- line" }, atOf(at(file, 1)))
  const yamlLines = lines.slice(1, close)
  const yaml = yamlLines.join("\n")
  let value: unknown
  try {
    value = parseYaml(yaml)
  } catch (error) {
    const line = errorLine(yaml, parseYaml)
    const where = line === undefined ? file : at(file, line + 1).slice(0, -2)
    throw new DiagnosticError(HAMUR_E1301, { message: (error as Error).message }, where ? { at: where } : undefined)
  }
  if (value === null || value === undefined) value = {}
  if (typeof value !== "object" || Array.isArray(value)) {
    throw new DiagnosticError(
      HAMUR_E1317,
      { problem: `must be a mapping (got ${Array.isArray(value) ? "array" : typeof value})` },
      atOf(at(file, 1)),
    )
  }
  if (cyclic(value)) {
    const alias = cyclicAlias(yaml, parseYaml)
    throw new DiagnosticError(
      HAMUR_E1317,
      { problem: `has ${alias ? `the alias *${alias}` : "an alias"}, which makes a cycle; the value must be JSON` },
      atOf(at(file, 1)),
    )
  }
  return {
    frontmatter: value as Record<string, unknown>,
    body: [...Array(close + 1).fill(""), ...lines.slice(close + 1)].join("\n"),
  }
}

/** The most text the search for an error's line may parse, summed over the prefixes it tries. */
const SEARCH_BUDGET = 4_000_000

/**
 * Bun.YAML's errors carry no position: the failing line is the one after the longest prefix that parses. Whether a
 * prefix parses is not monotone (one ending inside a `[` list fails), so every prefix is tried; `undefined` when that
 * would parse more than `SEARCH_BUDGET` characters.
 */
function errorLine(yaml: string, parseYaml: (text: string) => unknown): number | undefined {
  const ends: number[] = []
  let total = 0
  for (let at = yaml.indexOf("\n"); at !== -1; at = yaml.indexOf("\n", at + 1)) {
    ends.push(at)
    total += at
    if (total > SEARCH_BUDGET) return undefined
  }
  let parsed = 0
  for (const [index, end] of ends.entries()) {
    try {
      parseYaml(yaml.slice(0, end))
      parsed = index + 1
    } catch {}
  }
  return parsed + 1
}

function cyclic(value: unknown, path = new Set<object>()): boolean {
  if (value === null || typeof value !== "object") return false
  if (path.has(value)) return true
  path.add(value)
  for (const child of Object.values(value)) if (cyclic(child, path)) return true
  path.delete(value)
  return false
}

function cyclicAlias(yaml: string, parseYaml: (text: string) => unknown): string | undefined {
  for (const [, name] of yaml.matchAll(ALIAS)) {
    const escaped = name!.replace(/[.*+?^${}()|[\]\\]/g, "\\$&")
    const without = yaml.replace(new RegExp(`(^|[\\s,[{:-])\\*${escaped}(?=$|[\\s,\\]}])`, "gm"), "$1null")
    try {
      if (!cyclic(parseYaml(without))) return name
    } catch {}
  }
  return undefined
}
