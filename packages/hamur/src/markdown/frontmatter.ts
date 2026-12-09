import { DiagnosticError } from "../shared/diagnostics.ts"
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
    throw new DiagnosticError("HAMUR_E1317", "frontmatter is not closed by a --- line", atOf(at(file, 1)))
  const yamlLines = lines.slice(1, close)
  const yaml = yamlLines.join("\n")
  let value: unknown
  try {
    value = parseYaml(yaml)
  } catch (error) {
    throw new DiagnosticError(
      "HAMUR_E1317",
      `frontmatter: ${(error as Error).message}`,
      atOf(at(file, errorLine(yamlLines, parseYaml) + 1)),
    )
  }
  if (value === null || value === undefined) value = {}
  if (typeof value !== "object" || Array.isArray(value)) {
    throw new DiagnosticError(
      "HAMUR_E1317",
      `frontmatter must be a mapping (got ${Array.isArray(value) ? "array" : typeof value})`,
      atOf(at(file, 1)),
    )
  }
  if (cyclic(value)) {
    const alias = cyclicAlias(yaml, parseYaml)
    throw new DiagnosticError(
      "HAMUR_E1317",
      `frontmatter: alias ${alias ? `*${alias} ` : ""}makes a cycle; the value must be JSON`,
      atOf(at(file, 1)),
    )
  }
  return {
    frontmatter: value as Record<string, unknown>,
    body: [...Array(close + 1).fill(""), ...lines.slice(close + 1)].join("\n"),
  }
}

/** Bun.YAML's errors carry no position: the failing line is the one after the longest prefix that parses. */
function errorLine(lines: string[], parseYaml: (text: string) => unknown): number {
  let parsed = 0
  for (let count = 1; count < lines.length; count++) {
    try {
      parseYaml(lines.slice(0, count).join("\n"))
      parsed = count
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
