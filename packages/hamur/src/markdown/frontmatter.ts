import { DiagnosticError } from "../shared/diagnostic-link.ts"
import { HAMUR_E1301 } from "../shared/diagnostics/build/HAMUR_E1301.ts"
import { HAMUR_E1317 } from "../shared/diagnostics/build/HAMUR_E1317.ts"
import { copiesIn, readYaml, type YamlRead, type YamlTrust } from "../shared/yaml.ts"

export interface SplitFrontmatter {
  frontmatter: Record<string, unknown>
  /** The source with the frontmatter lines blanked, so line numbers stay those of the file. */
  body: string
}

export function at(file: string | undefined, line: number): string {
  return file ? `${file}:${line}: ` : `line ${line}: `
}

/** The `at` option of a message that starts with a location prefix ending in `: `. */
export const atOf = (prefix: string): { at?: string } => (prefix === "" ? {} : { at: prefix.slice(0, -2) })

/** A first line of exactly `---` opens frontmatter up to the next line of exactly `---`. */
export function splitFrontmatter(
  trust: YamlTrust,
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
  let read: YamlRead
  try {
    read = readYaml(yaml, parseYaml, trust)
  } catch (error) {
    const line = errorLine(yaml, parseYaml, trust === "app" ? 1 : copiesIn(yaml).copies)
    const where = line === undefined ? file : at(file, line + 1).slice(0, -2)
    throw new DiagnosticError(HAMUR_E1301, { message: (error as Error).message }, where ? { at: where } : undefined)
  }
  if (read.flaw !== undefined)
    throw new DiagnosticError(HAMUR_E1317, { problem: `has ${read.flaw}` }, atOf(at(file, (read.line ?? 0) + 1)))
  const value = read.value ?? {}
  if (typeof value !== "object" || Array.isArray(value)) {
    throw new DiagnosticError(
      HAMUR_E1317,
      { problem: `must be a mapping (got ${Array.isArray(value) ? "array" : typeof value})` },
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
 * would parse more than `SEARCH_BUDGET` characters, each as often as aliases may copy it.
 */
function errorLine(yaml: string, parseYaml: (text: string) => unknown, copies: number): number | undefined {
  const ends: number[] = []
  let total = 0
  for (let at = yaml.indexOf("\n"); at !== -1; at = yaml.indexOf("\n", at + 1)) {
    ends.push(at)
    total += at * copies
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
