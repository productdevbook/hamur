import { closing, findCalls, mask, members } from "../build/source-scan.ts"
import { importName } from "../config/imports.ts"
import { CliError } from "./types.ts"
import { diagnostic } from "../shared/diagnostics/index.ts"

export type ListKey = "modules" | "extends"

function cannot(key: ListKey, entry: string, reason: string): CliError {
  return new CliError("HAMUR_E0070", diagnostic("HAMUR_E0070", { reason, entry, key }))
}

function quoteOf(source: string, masked: string, items: Array<{ start: number; end: number }>): string {
  for (const item of items) {
    const first = masked[item.start + masked.slice(item.start, item.end).search(/\S/)]
    if (first === '"' || first === "'") return first
  }
  return /\bfrom\s*(["'])/.exec(source)?.[1] ?? '"'
}

function indentAt(source: string, offset: number): string {
  const lineStart = source.lastIndexOf("\n", offset - 1) + 1
  return /^[ \t]*/.exec(source.slice(lineStart, offset))![0]
}

/** The object literal of `export default defineConfig({ … })` or `export default { … }`: its `{` and `}` offsets. */
function configLiteral(masked: string, key: ListKey, entry: string): { open: number; close: number } {
  const call = findCalls(masked, ["defineConfig"]).find((found) =>
    /\bexport\s+default\s+$/.test(masked.slice(0, found.start)),
  )
  let open: number
  if (call) {
    open = call.open + 1 + masked.slice(call.open + 1).search(/\S/)
  } else {
    const plain = /\bexport\s+default\s+(?=\{)/.exec(masked)
    if (!plain) throw cannot(key, entry, "hamur.config.ts has no export default defineConfig({ … })")
    open = plain.index + plain[0].length
  }
  if (masked[open] !== "{") throw cannot(key, entry, "The argument of defineConfig is not an object literal")
  const close = closing(masked, open)
  if (close === -1) throw cannot(key, entry, "hamur.config.ts has an unclosed object literal")
  return { open, close }
}

/**
 * Appends the string `entry` to the array `key` of the config object literal in `source` and returns the new source; the source
 * itself when `entry` is listed. A missing `key` is added as the first key. A config that is not in that form throws a `CliError`.
 */
export function addToList(source: string, key: ListKey, entry: string, jsx: boolean): string {
  return addItem(
    source,
    jsx,
    key,
    JSON.stringify(entry),
    (quote) => `${quote}${entry}${quote}`,
    (text) => /^(["'`])(.*)\1$/s.test(text) && text.slice(1, -1) === entry,
  )
}

const IMPORT_STATEMENT = /^import\b[\s\S]*?(["'])\s*\1;?/gm

/** The name `source` binds as the default import of `specifier`, if it has one. */
function importedAs(source: string, specifier: string): string | undefined {
  const quoted = specifier.replace(/[.*+?^${}()|[\]\\/]/g, "\\$&")
  return new RegExp(`^import\\s+([A-Za-z_$][\\w$]*)\\s*(?:,\\s*\\{[^}]*\\}\\s*)?from\\s*(["'])${quoted}\\2`, "m").exec(
    source,
  )?.[1]
}

function declares(masked: string, name: string): boolean {
  return new RegExp(
    `\\b(?:const|let|var|function|class)\\s+${name}\\b|^import\\s+${name}\\b|^import\\b[^;]*?[{,]\\s*(?:[\\w$]+\\s+as\\s+)?${name}\\s*[,}]`,
    "m",
  ).test(masked)
}

/**
 * `source` with `import <name> from "<specifier>"` after its last import, with a `;` when that import (or, without one, any line) has one, and `<name>` listed in `modules`; a
 * module the config already imports keeps its name, and one already listed leaves the source as it is.
 */
export function addModule(source: string, specifier: string, jsx: boolean): string {
  const imported = importedAs(source, specifier)
  const masked = mask(source, { jsx })
  let name = imported ?? importName(specifier)
  if (!imported) for (let n = 2, base = name; declares(masked, name); n++) name = `${base}${n}`
  const shown = `${name} (import ${name} from ${JSON.stringify(specifier)})`
  const listed = addItem(
    source,
    jsx,
    "modules",
    shown,
    () => name,
    (text) => text === name || new RegExp(`^\\[\\s*${name.replace(/\$/g, "\\$")}\\s*,`).test(text),
  )
  if (imported) return listed
  let end = 0
  let semi = /;[ \t]*$/m.test(masked)
  for (const match of mask(listed, { jsx }).matchAll(IMPORT_STATEMENT))
    if (match.index + match[0].length > end) {
      end = match.index + match[0].length
      semi = match[0].endsWith(";")
    }
  const quote = quoteOf(listed, masked, [])
  const line = `import ${name} from ${quote}${specifier}${quote}${semi ? ";" : ""}`
  return end === 0
    ? `${line}\n${listed.startsWith("\n") ? "" : "\n"}${listed}`
    : `${listed.slice(0, end)}\n${line}${listed.slice(end)}`
}

function addItem(
  source: string,
  jsx: boolean,
  key: ListKey,
  entry: string,
  write: (quote: string) => string,
  isListed: (text: string) => boolean,
): string {
  const masked = mask(source, { jsx })
  const { open, close } = configLiteral(masked, key, entry)
  const properties = members(masked, open, close)
  for (const property of properties)
    if (masked.slice(property.start, property.end).trimStart().startsWith("..."))
      throw cannot(key, entry, "The config has a spread")

  let found: { start: number; end: number; keyEnd: number } | undefined
  for (const property of properties) {
    const match = /^\s*(?:([\w$]+)|(["'])( *)\2)\s*:/.exec(masked.slice(property.start, property.end))
    if (!match) continue
    const quoteAt = property.start + match[0].search(/\S/)
    const name = match[1] ?? source.slice(quoteAt + 1, quoteAt + 1 + match[3]!.length)
    if (name === key) found = { ...property, keyEnd: property.start + match[0].length }
  }

  if (!found) {
    const text = `${key}: [${write(quoteOf(source, masked, []))}]`
    if (properties.length === 0) return `${source.slice(0, open)}{ ${text} }${source.slice(close + 1)}`
    const first = properties[0]!.start + masked.slice(properties[0]!.start, properties[0]!.end).search(/\S/)
    const multiline = source.slice(open + 1, first).includes("\n")
    return multiline
      ? `${source.slice(0, open + 1)}\n${indentAt(source, first)}${text},${source.slice(open + 1)}`
      : `${source.slice(0, first)}${text}, ${source.slice(first)}`
  }

  const bracket = found.keyEnd + masked.slice(found.keyEnd, found.end).search(/\S|$/)
  if (masked[bracket] !== "[") throw cannot(key, entry, `${key} is not an array literal in hamur.config.ts`)
  const end = closing(masked, bracket)
  if (end === -1) throw cannot(key, entry, `${key} is not closed in hamur.config.ts`)
  const items = members(masked, bracket, end)
  for (const item of items) if (isListed(source.slice(item.start, item.end).trim())) return source
  const written = write(quoteOf(source, masked, items))
  if (items.length === 0) return `${source.slice(0, bracket + 1)}${written}${source.slice(end)}`
  const last = items[items.length - 1]!
  const lastEnd = last.start + masked.slice(last.start, last.end).trimEnd().length
  const lastStart = last.start + masked.slice(last.start, last.end).search(/\S/)
  const multiline = source.slice(bracket, end).includes("\n")
  const separator = multiline ? `,\n${indentAt(source, lastStart)}` : ", "
  return `${source.slice(0, lastEnd)}${separator}${written}${source.slice(lastEnd)}`
}
