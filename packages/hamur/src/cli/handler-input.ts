import { closing, mask, members } from "../build/source-scan.ts"

/** One name of a handler's input; `value` says whether it takes one string of the URL, a list of them or neither, and is absent when the text does not say it. */
export interface InputField {
  name: string
  optional: boolean
  value?: "text" | "list" | "other"
}

const NAME = /^\s*([A-Za-z_$][\w$]*)(\?)?\s*:\s*/
const TEXT = /^[\w$]+\.(?:string\(|(?:number|integer|boolean)\(\{[^{}]*\bcoerce:\s*true\b)/
const OTHER = /^[\w$]+\.(?:number|integer|int|boolean|bigint|date|literal|enum|object|record|tuple)\(/
const CALL = /^[\w$]+\.([\w$]+)(?=\()/
const WRAPPERS = ["optional", "nullable", "nullish"]
const LINK = /^\s*\.\s*([\w$]+)\s*(?=\()/
const FILLED = ["optional", "nullish", "default", "prefault", "catch"]

/** What the schema `written` takes; `undefined` when it is not a plain one, which may be optional too. */
function schemaValue(written: string): Omit<InputField, "name"> | undefined {
  const call = CALL.exec(written)
  if (!call) return undefined
  const end = closing(written, call[0].length)
  const name = call[1]!
  let optional = false
  let value: InputField["value"]
  if (name === "array" || WRAPPERS.includes(name)) {
    const inner = schemaValue(written.slice(call[0].length + 1, end).trimStart())
    if (!inner) return undefined
    if (name === "array") value = inner.value === "text" ? "list" : "other"
    else {
      value = inner.value
      optional = inner.optional || name !== "nullable"
    }
  } else if (TEXT.test(written)) value = "text"
  else if (OTHER.test(written)) value = "other"
  else return undefined
  let rest = written.slice(end + 1)
  for (let link = LINK.exec(rest); link; link = LINK.exec(rest)) {
    optional ||= FILLED.includes(link[1]!)
    if (link[1] === "array") value = value === "text" ? "list" : "other"
    rest = rest.slice(closing(rest, link[0].length) + 1)
  }
  return { optional, value }
}

/** `text` at each of `marks` that stands in no bracket. */
function splitOutside(text: string, marks: string): string[] {
  const parts: string[] = []
  let depth = 0
  let from = 0
  for (let at = 0; at < text.length; at++) {
    const char = text[at]!
    if ("([{<".includes(char)) depth++
    else if (")]}".includes(char) || (char === ">" && text[at - 1] !== "=")) depth--
    else if (depth === 0 && marks.includes(char)) {
      parts.push(text.slice(from, at))
      from = at + 1
    }
  }
  return [...parts, text.slice(from)]
}

const NOT_TEXT =
  /^(?:number|boolean|bigint|null|Date|readonly\s.*|.*\[\]|(?:Array|ReadonlyArray)<.*>|\{.*\}|["'\d].*)$/s

function typeValue(type: string): InputField["value"] {
  const parts = splitOutside(type, "|").map((part) => part.trim())
  if (parts.includes("string")) return "text"
  if (parts.some((part) => /^(?:(?:readonly\s+)?string\[\]|(?:Array|ReadonlyArray)<string>)$/.test(part))) return "list"
  return parts.every((part) => NOT_TEXT.test(part)) ? "other" : undefined
}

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
    const taken = schemaValue(written)
    if (!taken) return undefined
    fields.push({ name: key[1]!, ...taken })
  }
  return fields
}

function typeFields(masked: string, { open, close }: { open: number; close: number }): InputField[] | undefined {
  const fields: InputField[] = []
  for (const part of splitOutside(masked.slice(open + 1, close), ";,\n").filter((line) => line.trim())) {
    const key = NAME.exec(part)
    if (!key) return undefined
    const type = part.slice(key[0].length).trim()
    const bare = type.replace(/\s*\|\s*undefined$/, "")
    const value = typeValue(bare)
    fields.push({
      name: key[1]!,
      optional: key[2] !== undefined || bare !== type,
      ...(value ? { value } : {}),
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
