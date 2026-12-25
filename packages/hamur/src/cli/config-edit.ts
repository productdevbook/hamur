import { closing, findCalls, mask, members } from "../build/source-scan.ts"
import { importName } from "../config/imports.ts"
import { CliError } from "./types.ts"
import { diagnostic } from "../shared/diagnostics/index.ts"

export type ListKey = "use"

function cannot(key: ListKey, entry: string, reason: string): CliError {
  return new CliError("HAMUR_E0070", diagnostic("HAMUR_E0070", { reason, entry, key }))
}

function quoteOf(source: string): string {
  return /\bfrom\s*(["'])/.exec(source)?.[1] ?? '"'
}

function indentAt(source: string, offset: number): string {
  const lineStart = source.lastIndexOf("\n", offset - 1) + 1
  return /^[ \t]*/.exec(source.slice(lineStart, offset))![0]
}

const PARAMETERS = /\s*(?::[^=;{]*?)?=>\s*/y

/** The object literal a config function returns: an arrow's parenthesized object, or the only `return { … }` of its block. */
function returned(masked: string, start: number): { open: number; close: number } | undefined {
  let at = start
  const asyncKeyword = /async\b\s*/y
  asyncKeyword.lastIndex = at
  if (asyncKeyword.test(masked)) at = asyncKeyword.lastIndex
  let body: number
  if (masked.startsWith("function", at)) {
    const open = masked.indexOf("(", at)
    const end = open === -1 ? -1 : closing(masked, open)
    if (end === -1) return undefined
    const block = /\s*(?::[^{;]*?)?(?=\{)/y
    block.lastIndex = end + 1
    if (!block.test(masked)) return undefined
    body = block.lastIndex
  } else {
    let end: number
    if (masked[at] === "(") end = closing(masked, at)
    else {
      const name = /[A-Za-z_$][\w$]*/y
      name.lastIndex = at
      if (!name.test(masked)) return undefined
      end = name.lastIndex - 1
    }
    if (end === -1) return undefined
    PARAMETERS.lastIndex = end + 1
    if (!PARAMETERS.test(masked)) return undefined
    body = PARAMETERS.lastIndex
  }
  if (masked[body] === "(") {
    const end = closing(masked, body)
    const open = body + 1 + masked.slice(body + 1).search(/\S/)
    if (end === -1 || masked[open] !== "{") return undefined
    const close = closing(masked, open)
    return close !== -1 && masked.slice(close + 1, end).trim() === "" ? { open, close } : undefined
  }
  if (masked[body] !== "{") return undefined
  const blockEnd = closing(masked, body)
  const statement = /\s*return\s*(?=\{)/y
  statement.lastIndex = body + 1
  if (blockEnd === -1 || !statement.test(masked)) return undefined
  const open = statement.lastIndex
  const close = closing(masked, open)
  return close !== -1 && /^\s*;?\s*$/.test(masked.slice(close + 1, blockEnd)) ? { open, close } : undefined
}

export type ConfigLocation = { open: number; close: number; plain: boolean; fn: boolean } | { reason: string }

/** The object literal of the config in `export default defineConfig({ … })`, `export default { … }` or the object a config function returns: its `{` and `}` offsets, or why there is none; `fn` is the function form, the only one a config loads in. */
export function locateConfig(masked: string): ConfigLocation {
  const call = findCalls(masked, ["defineConfig"]).find((found) =>
    /\bexport\s+default\s+$/.test(masked.slice(0, found.start)),
  )
  let open: number
  let fn = false
  if (call) {
    open = call.open + 1 + masked.slice(call.open + 1).search(/\S/)
    if (masked[open] !== "{") {
      const found = returned(masked, open)
      if (!found)
        return { reason: "The argument of defineConfig is not an object literal or a function that returns one" }
      return { ...found, plain: false, fn: true }
    }
  } else {
    const plain = /\bexport\s+default\s+(?=\{)/.exec(masked)
    if (!plain) return { reason: "hamur.config.ts has no export default defineConfig(() => ({ … }))" }
    open = plain.index + plain[0].length
  }
  const close = closing(masked, open)
  if (close === -1) return { reason: "hamur.config.ts has an unclosed object literal" }
  return { open, close, plain: call === undefined, fn }
}

/** `source` with the object of `export default defineConfig({ … })` returned by a function, `defineConfig(() => ({ … }))`; any other form as it is. */
export function configFunction(source: string, jsx: boolean): string {
  const found = locateConfig(mask(source, { jsx }))
  if ("reason" in found || found.fn || found.plain) return source
  return (
    source.slice(0, found.open) +
    "() => (" +
    source.slice(found.open, found.close + 1) +
    ")" +
    source.slice(found.close + 1)
  )
}

function configLiteral(masked: string, key: ListKey, entry: string): { open: number; close: number } {
  const found = locateConfig(masked)
  if ("reason" in found) throw cannot(key, entry, found.reason)
  if (!found.fn)
    throw cannot(
      key,
      entry,
      "hamur.config.ts exports an object; export a function: export default defineConfig(() => ({ … }))",
    )
  return found
}

/**
 * Appends the code `entry` (a call such as `base()`) to the array `key` of the config object literal in `source` and returns the new source; the
 * source itself when `entry` is listed. A missing `key` is added as the first key. A config that is not in that form throws a `CliError`.
 */
export function addToList(source: string, key: ListKey, entry: string, jsx: boolean): string {
  return addItem(source, jsx, key, entry, (text) => text === entry)
}

const IMPORT_STATEMENT = /^import\b[\s\S]*?(["'])\s*\1(?:\s*(?:with|assert)\s*\{[^}]*\})?;?/gm

/** The name `source` binds as the default import of `specifier`, if it has one. */
function importedAs(source: string, masked: string, specifier: string): string | undefined {
  const quoted = specifier.replace(/[.*+?^${}()|[\]\\/]/g, "\\$&")
  const imports = new RegExp(
    `^import\\s+([A-Za-z_$][\\w$]*)\\s*(?:,\\s*\\{[^}]*\\}\\s*)?from\\s*(["'])${quoted}\\2`,
    "gm",
  )
  return [...source.matchAll(imports)].find((match) => masked.startsWith("import", match.index))?.[1]
}

export function declares(masked: string, name: string): boolean {
  return new RegExp(
    `\\b(?:const|let|var|function|class)\\s+${name}\\b|^import\\s+${name}\\b|^import\\b[^;]*?[{,]\\s*(?:[\\w$]+\\s+as\\s+)?${name}\\s*[,}]`,
    "m",
  ).test(masked)
}

/**
 * `source` with `import <name> from "<specifier>"` after its last import, with a `;` when that import (or, without one, any line) has one, and
 * `<name>(<options>)` appended to `use`; `name` is the import name of the specifier unless given. A module the config already imports keeps its name,
 * and one already called in `use` leaves the source as it is.
 */
export function addModule(source: string, specifier: string, jsx: boolean, wanted?: string, options = ""): string {
  const masked = mask(source, { jsx })
  const imported = importedAs(source, masked, specifier)
  let name = imported ?? wanted ?? importName(specifier)
  if (!imported) for (let n = 2, base = name; declares(masked, name); n++) name = `${base}${n}`
  const escaped = name.replace(/\$/g, "\\$")
  const listed = addItem(
    source,
    jsx,
    "use",
    `${name}(${options.replaceAll('"', quoteOf(source))})`,
    (text) => new RegExp(`^${escaped}\\s*\\(`).test(text),
    `${name}(${options}) (import ${name} from ${JSON.stringify(specifier)})`,
  )
  if (imported) return listed
  return insertImport(listed, jsx, (quote, semi) => `import ${name} from ${quote}${specifier}${quote}${semi}`)
}

/** `source` with the import line `line(quote, semi)` after its last import, in the quote and with the semicolon the file already uses. */
export function insertImport(source: string, jsx: boolean, line: (quote: string, semi: string) => string): string {
  const masked = mask(source, { jsx })
  let end = 0
  let semi = /;[ \t]*$/m.test(masked)
  for (const match of masked.matchAll(IMPORT_STATEMENT))
    if (match.index + match[0].length > end) {
      end = match.index + match[0].length
      semi = match[0].endsWith(";")
    }
  const text = line(quoteOf(source), semi ? ";" : "")
  return end === 0
    ? `${text}\n${source.startsWith("\n") ? "" : "\n"}${source}`
    : `${source.slice(0, end)}\n${text}${source.slice(end)}`
}

function addItem(
  source: string,
  jsx: boolean,
  key: ListKey,
  entry: string,
  isListed: (text: string) => boolean,
  shown: string = entry,
): string {
  const masked = mask(source, { jsx })
  const { open, close } = configLiteral(masked, key, shown)
  const properties = members(masked, open, close)
  for (const property of properties)
    if (masked.slice(property.start, property.end).trimStart().startsWith("..."))
      throw cannot(key, shown, "The config has a spread")

  let found: { start: number; end: number; keyEnd: number } | undefined
  for (const property of properties) {
    if (masked.slice(property.start, property.end).trim() === key)
      throw cannot(key, shown, `${key} is not an array literal in hamur.config.ts`)
    const match = /^\s*(?:([\w$]+)|(["'])( *)\2)\s*:/.exec(masked.slice(property.start, property.end))
    if (!match) continue
    const quoteAt = property.start + match[0].search(/\S/)
    const name = match[1] ?? source.slice(quoteAt + 1, quoteAt + 1 + match[3]!.length)
    if (name === key) found = { ...property, keyEnd: property.start + match[0].length }
  }

  if (!found) {
    const text = `${key}: [${entry}]`
    if (properties.length === 0) return `${source.slice(0, open)}{ ${text} }${source.slice(close + 1)}`
    const first = properties[0]!.start + masked.slice(properties[0]!.start, properties[0]!.end).search(/\S/)
    const multiline = source.slice(open + 1, first).includes("\n")
    return multiline
      ? `${source.slice(0, open + 1)}\n${indentAt(source, first)}${text},${source.slice(open + 1)}`
      : `${source.slice(0, first)}${text}, ${source.slice(first)}`
  }

  const bracket = found.keyEnd + masked.slice(found.keyEnd, found.end).search(/\S|$/)
  if (masked[bracket] !== "[") throw cannot(key, shown, `${key} is not an array literal in hamur.config.ts`)
  const end = closing(masked, bracket)
  if (end === -1) throw cannot(key, shown, `${key} is not closed in hamur.config.ts`)
  const items = members(masked, bracket, end)
  for (const item of items) if (isListed(masked.slice(item.start, item.end).trim())) return source
  if (items.length === 0) return `${source.slice(0, bracket + 1)}${entry}${source.slice(end)}`
  const last = items[items.length - 1]!
  const lastEnd = last.start + masked.slice(last.start, last.end).trimEnd().length
  const lastStart = last.start + masked.slice(last.start, last.end).search(/\S/)
  const multiline = source.slice(bracket, end).includes("\n")
  const separator = multiline ? `,\n${indentAt(source, lastStart)}` : ", "
  return `${source.slice(0, lastEnd)}${separator}${entry}${source.slice(lastEnd)}`
}
