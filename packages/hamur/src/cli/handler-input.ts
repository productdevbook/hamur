import { closing, mask, members } from "../build/source-scan.ts"

/** One name of a handler's input; `text` says it takes a string of the URL. */
export interface InputField {
  name: string
  optional: boolean
  text: boolean
}

const NAME = /^\s*([A-Za-z_$][\w$]*)(\?)?\s*:\s*/
const TEXT = /^[\w$]+\.(?:string\(|(?:number|integer|boolean)\(\{[^{}]*\bcoerce:\s*true\b)/
const OPTIONAL = /^[\w$]+\.optional\(\s*/

/** The `{ … }` of `masked` that starts at `from` and ends the text at `to`, but for what `after` takes. */
function braceAt(masked: string, from: number, to: number, after: RegExp): { open: number; close: number } | undefined {
  if (masked[from] !== "{") return undefined
  const close = closing(masked, from)
  return close !== -1 && close < to && after.test(masked.slice(close + 1, to)) ? { open: from, close } : undefined
}

function schemaFields(masked: string, start: number, end: number): InputField[] | undefined {
  const object = /^\s*[\w$]+\.object\(\s*/.exec(masked.slice(start, end))
  const brace = object && braceAt(masked, start + object[0].length, end, /^\s*,?\s*\)\s*$/)
  if (!brace) return undefined
  const fields: InputField[] = []
  for (const part of members(masked, brace.open, brace.close)) {
    const text = masked.slice(part.start, part.end)
    if (!text.trim()) continue
    const key = NAME.exec(text)
    if (!key || key[2]) return undefined
    const written = text.slice(key[0].length)
    const optional = OPTIONAL.exec(written)
    const value = written.slice(optional?.[0].length ?? 0)
    fields.push({
      name: key[1]!,
      optional: optional !== null,
      text: TEXT.test(value),
    })
  }
  return fields
}

function typeFields(masked: string, { open, close }: { open: number; close: number }): InputField[] | undefined {
  const fields: InputField[] = []
  for (const part of masked
    .slice(open + 1, close)
    .split(/[;,\n]/)
    .filter((line) => line.trim())) {
    const key = NAME.exec(part)
    if (!key) return undefined
    const type = part.slice(key[0].length).trim()
    const bare = type.replace(/\s*\|\s*undefined$/, "")
    fields.push({
      name: key[1]!,
      optional: key[2] !== undefined || bare !== type,
      text: bare === "string",
    })
  }
  return fields
}

/** The fields of what the handler `name` of a file takes, `[]` for one that takes nothing, `undefined` when the text does not say it plainly. */
export function inputFields(source: string, name: string): InputField[] | undefined {
  const masked = mask(source, { jsx: false })
  const declared = new RegExp(
    `(?<![\\w$.])const\\s+${name.replaceAll("$", "\\$")}\\s*=\\s*defineHandler\\s*\\(\\s*(?=\\{)`,
  ).exec(masked)
  if (!declared) return undefined
  const open = declared.index + declared[0].length
  const parts = members(masked, open, closing(masked, open))
  for (const { start, end } of parts) {
    const key = /^\s*input\s*(:?)/.exec(masked.slice(start, end))
    if (key) return key[1] ? schemaFields(masked, start + key[0].length, end) : undefined
  }
  for (const { start, end } of parts) {
    const head = /^\s*(?:async\s+)?handler\s*(?::\s*(?:async\s*)?)?\(/.exec(masked.slice(start, end))
    if (!head) continue
    const paren = start + head[0].length - 1
    const first = members(masked, paren, closing(masked, paren))[0]
    const text = first ? masked.slice(first.start, first.end) : ""
    if (!text.trim() || /^\s*_[\w$]*\s*(?::|$)/.test(text)) return []
    const from = first!.start + /^\s*/.exec(text)![0].length
    const after = masked[from] === "{" ? closing(masked, from) + 1 : from + /^[\w$]*/.exec(text.trimStart())![0].length
    const type = /^\s*:\s*/.exec(masked.slice(after, first!.end))
    const brace = type && braceAt(masked, after + type[0].length, first!.end, /^\s*$/)
    return brace ? typeFields(masked, brace) : undefined
  }
  return undefined
}
