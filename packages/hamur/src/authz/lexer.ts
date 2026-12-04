export interface Loc {
  readonly file: string
  readonly line: number
  readonly column: number
}

export type TokenKind = "ident" | "number" | "string" | "slot" | "punct" | "eof"

export interface Token {
  readonly kind: TokenKind
  readonly text: string
  readonly start: number
  readonly loc: Loc
}

export class CedarSyntaxError extends Error {
  readonly file: string
  readonly line: number
  readonly column: number
  readonly reason: string

  constructor(loc: Loc, reason: string) {
    super(`${loc.file}:${loc.line}:${loc.column}: ${reason}`)
    this.name = "CedarSyntaxError"
    this.file = loc.file
    this.line = loc.line
    this.column = loc.column
    this.reason = reason
  }
}

export const RESERVED: ReadonlySet<string> = new Set([
  "true",
  "false",
  "if",
  "then",
  "else",
  "in",
  "like",
  "has",
  "is",
  "__cedar",
])

const TWO_CHAR = new Set(["::", "==", "!=", "<=", ">=", "||", "&&"])
const ONE_CHAR = new Set("@.,;:(){}[]<>+-*/%!=")
const IDENT_START = /[_a-zA-Z]/
const IDENT_PART = /[_a-zA-Z0-9]/
const DIGIT = /[0-9]/
const SPACE = /\s/
const HEX = /^[0-9a-fA-F]$/

export interface Lexer {
  readonly tokens: readonly Token[]
  locate(offset: number): Loc
}

export function lex(source: string, file: string, mode: "policy" | "schema"): Lexer {
  const lineStarts = [0]
  for (let i = 0; i < source.length; i++) if (source[i] === "\n") lineStarts.push(i + 1)

  const locate = (offset: number): Loc => {
    let low = 0
    let high = lineStarts.length - 1
    while (low < high) {
      const middle = (low + high + 1) >> 1
      if (lineStarts[middle]! <= offset) low = middle
      else high = middle - 1
    }
    return { file, line: low + 1, column: offset - lineStarts[low]! + 1 }
  }

  const tokens: Token[] = []
  const push = (kind: TokenKind, start: number, end: number) =>
    tokens.push({ kind, text: source.slice(start, end), start, loc: locate(start) })

  let i = 0
  while (i < source.length) {
    const char = source[i]!
    if (SPACE.test(char)) {
      i++
      continue
    }
    if (char === "/" && source[i + 1] === "/") {
      while (i < source.length && source[i] !== "\n" && source[i] !== "\r") i++
      continue
    }
    const start = i
    if (IDENT_START.test(char)) {
      while (i < source.length && IDENT_PART.test(source[i]!)) i++
      push("ident", start, i)
      continue
    }
    if (DIGIT.test(char)) {
      while (i < source.length && DIGIT.test(source[i]!)) i++
      push("number", start, i)
      continue
    }
    if (char === '"') {
      i++
      while (i < source.length && source[i] !== '"') i += source[i] === "\\" ? 2 : 1
      if (i >= source.length) throw new CedarSyntaxError(locate(start), "unterminated string")
      i++
      push("string", start, i)
      continue
    }
    if (char === "?") {
      if (mode === "schema") {
        i++
        push("punct", start, i)
        continue
      }
      if (IDENT_START.test(source[i + 1] ?? "")) {
        i++
        while (i < source.length && IDENT_PART.test(source[i]!)) i++
        push("slot", start, i)
        continue
      }
    }
    const pair = source.slice(i, i + 2)
    if (TWO_CHAR.has(pair)) {
      i += 2
      push("punct", start, i)
      continue
    }
    if (ONE_CHAR.has(char)) {
      i++
      push("punct", start, i)
      continue
    }
    const code = source.codePointAt(i)!
    throw new CedarSyntaxError(locate(start), `unexpected character ${JSON.stringify(String.fromCodePoint(code))}`)
  }
  tokens.push({ kind: "eof", text: "", start: source.length, loc: locate(source.length) })
  return { tokens, locate }
}

export type LikePart = { readonly kind: "text"; readonly text: string } | { readonly kind: "wildcard" }

export function unescape(token: Token, lexer: Lexer, pattern: false): string
export function unescape(token: Token, lexer: Lexer, pattern: true): readonly LikePart[]
export function unescape(token: Token, lexer: Lexer, pattern: boolean): string | readonly LikePart[] {
  const raw = token.text
  const parts: LikePart[] = []
  let text = ""
  let i = 1
  const end = raw.length - 1
  const fail = (at: number, length: number): never => {
    throw new CedarSyntaxError(
      lexer.locate(token.start + at),
      `invalid escape ${raw.slice(at, Math.min(at + length, end))} in a string`,
    )
  }
  while (i < end) {
    const char = raw[i]!
    if (pattern && char === "*") {
      if (text) parts.push({ kind: "text", text })
      text = ""
      parts.push({ kind: "wildcard" })
      i++
      continue
    }
    if (char !== "\\") {
      text += char
      i++
      continue
    }
    const next = raw[i + 1]
    switch (next) {
      case "n":
        text += "\n"
        i += 2
        continue
      case "r":
        text += "\r"
        i += 2
        continue
      case "t":
        text += "\t"
        i += 2
        continue
      case "0":
        text += "\0"
        i += 2
        continue
      case "\\":
      case '"':
      case "'":
        text += next
        i += 2
        continue
      case "*":
        if (!pattern) fail(i, 2)
        text += "*"
        i += 2
        continue
      case "x": {
        const hex = raw.slice(i + 2, i + 4)
        if (hex.length !== 2 || !HEX.test(hex[0]!) || !HEX.test(hex[1]!) || Number.parseInt(hex, 16) > 0x7f) fail(i, 4)
        text += String.fromCharCode(Number.parseInt(hex, 16))
        i += 4
        continue
      }
      case "u": {
        if (raw[i + 2] !== "{") fail(i, 3)
        const close = raw.indexOf("}", i + 3)
        if (close === -1 || close > end) fail(i, end - i)
        const body = raw.slice(i + 3, close)
        const digits = body.replaceAll("_", "")
        const valid =
          body.length > 0 &&
          body[0] !== "_" &&
          digits.length >= 1 &&
          digits.length <= 6 &&
          [...digits].every((digit) => HEX.test(digit))
        const code = valid ? Number.parseInt(digits, 16) : -1
        if (code < 0 || code > 0x10ffff || (code >= 0xd800 && code <= 0xdfff)) fail(i, close - i + 1)
        text += String.fromCodePoint(code)
        i = close + 1
        continue
      }
      default:
        fail(i, 2)
    }
  }
  if (!pattern) return text
  if (text) parts.push({ kind: "text", text })
  return parts
}

export function describe(token: Token): string {
  if (token.kind === "eof") return "the end of the file"
  if (token.kind === "string") return `the string ${token.text}`
  return JSON.stringify(token.text)
}

export function deepFreeze<T>(value: T): T {
  if (value === null || typeof value !== "object" || Object.isFrozen(value)) return value
  Object.freeze(value)
  for (const child of Object.values(value)) deepFreeze(child)
  return value
}
