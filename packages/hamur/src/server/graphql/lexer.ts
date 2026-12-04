export type TokenKind =
  | "<SOF>"
  | "<EOF>"
  | "!"
  | "$"
  | "&"
  | "("
  | ")"
  | "..."
  | "."
  | ":"
  | "="
  | "@"
  | "["
  | "]"
  | "{"
  | "|"
  | "}"
  | "Name"
  | "Int"
  | "Float"
  | "String"
  | "BlockString"

export interface Token {
  readonly kind: TokenKind
  readonly start: number
  readonly end: number
  readonly line: number
  readonly column: number
  readonly value: string
}

export class GraphQLSyntaxError extends Error {
  readonly line: number
  readonly column: number
  readonly locations: ReadonlyArray<{ line: number; column: number }>

  constructor(description: string, line: number, column: number) {
    super(`Syntax Error: ${description}`)
    this.name = "GraphQLSyntaxError"
    this.line = line
    this.column = column
    this.locations = [{ line, column }]
  }
}

export interface Lexer {
  readonly source: string
  token: Token
  lastToken: Token
  advance(): Token
  lookahead(): Token
}

export interface LexerOptions {
  maxTokens?: number
}

const PUNCTUATORS = new Map<number, TokenKind>([
  [33, "!"],
  [36, "$"],
  [38, "&"],
  [40, "("],
  [41, ")"],
  [58, ":"],
  [61, "="],
  [64, "@"],
  [91, "["],
  [93, "]"],
  [123, "{"],
  [124, "|"],
  [125, "}"],
])

const ESCAPES = new Map<number, string>([
  [34, '"'],
  [92, "\\"],
  [47, "/"],
  [98, "\b"],
  [102, "\f"],
  [110, "\n"],
  [114, "\r"],
  [116, "\t"],
])

const isDigit = (c: number) => c >= 48 && c <= 57
const isNameStart = (c: number) => (c >= 65 && c <= 90) || (c >= 97 && c <= 122) || c === 95
const isNameContinue = (c: number) => isNameStart(c) || isDigit(c)
const isHighSurrogate = (c: number) => c >= 0xd800 && c <= 0xdbff
const isLowSurrogate = (c: number) => c >= 0xdc00 && c <= 0xdfff

function hexValue(c: number): number {
  if (c >= 48 && c <= 57) return c - 48
  if (c >= 65 && c <= 70) return c - 55
  if (c >= 97 && c <= 102) return c - 87
  return -1
}

export function locate(source: string, position: number): { line: number; column: number } {
  let line = 1
  let lineStart = 0
  const end = Math.min(position, source.length)
  for (let i = 0; i < end; i++) {
    const c = source.charCodeAt(i)
    if (c === 10 || (c === 13 && source.charCodeAt(i + 1) !== 10)) {
      line++
      lineStart = i + 1
    }
  }
  return { line, column: position - lineStart + 1 }
}

function describeChar(source: string, position: number): string {
  if (position >= source.length) return "<EOF>"
  const code = source.codePointAt(position)!
  if (code < 0x20 || (code >= 0x7f && code < 0xa0) || isHighSurrogate(code) || isLowSurrogate(code)) {
    return `U+${code.toString(16).toUpperCase().padStart(4, "0")}`
  }
  return `"${String.fromCodePoint(code)}"`
}

function dedentBlockString(lines: string[]): string {
  let common = Infinity
  let first = -1
  let last = -1
  for (let i = 0; i < lines.length; i++) {
    const text = lines[i]!
    let indent = 0
    while (indent < text.length && (text.charCodeAt(indent) === 32 || text.charCodeAt(indent) === 9)) indent++
    if (indent === text.length) continue
    if (first === -1) first = i
    last = i
    if (i !== 0 && indent < common) common = indent
  }
  if (first === -1) return ""
  const out: string[] = []
  for (let i = first; i <= last; i++) {
    const text = lines[i]!
    out.push(i === 0 ? text : text.slice(common === Infinity ? 0 : common))
  }
  return out.join("\n")
}

export function createLexer(source: string, options: LexerOptions = {}): Lexer {
  const maxTokens = options.maxTokens ?? Number.POSITIVE_INFINITY
  const length = source.length
  let pos = 0
  let line = 1
  let lineStart = 0
  let count = 0
  let pending: Token | undefined

  const start: Token = { kind: "<SOF>", start: 0, end: 0, line: 0, column: 0, value: "" }
  const lexer: Lexer = { source, token: start, lastToken: start, advance, lookahead }

  function fail(description: string, at: number): never {
    const where = locate(source, at)
    throw new GraphQLSyntaxError(description, where.line, where.column)
  }

  function make(kind: TokenKind, from: number, to: number, value = ""): Token {
    if (kind !== "<EOF>" && ++count > maxTokens) {
      fail(`Document contains more than ${maxTokens} tokens. Parsing aborted.`, from)
    }
    return { kind, start: from, end: to, line, column: from - lineStart + 1, value }
  }

  function newline(c: number) {
    pos += c === 13 && source.charCodeAt(pos + 1) === 10 ? 2 : 1
    line++
    lineStart = pos
  }

  function checkCharacter(context: string) {
    const c = source.charCodeAt(pos)
    if ((c < 0x20 && c !== 9) || isLowSurrogate(c)) {
      fail(`Invalid character within ${context}: ${describeChar(source, pos)}.`, pos)
    }
    if (isHighSurrogate(c)) {
      if (!isLowSurrogate(source.charCodeAt(pos + 1))) {
        fail(`Invalid character within ${context}: ${describeChar(source, pos)}.`, pos)
      }
      pos += 2
    } else {
      pos++
    }
  }

  function readDigits() {
    if (!isDigit(source.charCodeAt(pos))) {
      fail(`Invalid number, expected digit but got: ${describeChar(source, pos)}.`, pos)
    }
    while (isDigit(source.charCodeAt(pos))) pos++
  }

  function readNumber(): Token {
    const from = pos
    let isFloat = false
    if (source.charCodeAt(pos) === 45) pos++
    if (source.charCodeAt(pos) === 48) {
      pos++
      if (isDigit(source.charCodeAt(pos))) {
        fail(`Invalid number, unexpected digit after 0: ${describeChar(source, pos)}.`, pos)
      }
    } else {
      readDigits()
    }
    if (source.charCodeAt(pos) === 46) {
      isFloat = true
      pos++
      readDigits()
    }
    const e = source.charCodeAt(pos)
    if (e === 69 || e === 101) {
      isFloat = true
      pos++
      const sign = source.charCodeAt(pos)
      if (sign === 43 || sign === 45) pos++
      readDigits()
    }
    const next = source.charCodeAt(pos)
    if (next === 46 || isNameStart(next)) {
      fail(`Invalid number, expected digit but got: ${describeChar(source, pos)}.`, pos)
    }
    return make(isFloat ? "Float" : "Int", from, pos, source.slice(from, pos))
  }

  function readEscape(): string {
    const c = source.charCodeAt(pos + 1)
    const simple = ESCAPES.get(c)
    if (simple !== undefined) {
      pos += 2
      return simple
    }
    if (c !== 117) {
      fail(`Invalid character escape sequence: "${source.slice(pos, pos + 2)}".`, pos)
    }
    if (source.charCodeAt(pos + 2) === 123) {
      let i = pos + 3
      let code = 0
      while (i < length && source.charCodeAt(i) !== 125) {
        const digit = hexValue(source.charCodeAt(i))
        if (digit === -1 || i - pos > 12) break
        code = code * 16 + digit
        i++
      }
      if (source.charCodeAt(i) !== 125 || i === pos + 3 || code > 0x10ffff || (code >= 0xd800 && code <= 0xdfff)) {
        fail(`Invalid Unicode escape sequence: "${source.slice(pos, i + 1)}".`, pos)
      }
      pos = i + 1
      return String.fromCodePoint(code)
    }
    const unit = readFourHex(pos + 2)
    if (unit === -1) fail(`Invalid Unicode escape sequence: "${source.slice(pos, pos + 6)}".`, pos)
    if (isHighSurrogate(unit)) {
      if (source.charCodeAt(pos + 6) === 92 && source.charCodeAt(pos + 7) === 117) {
        const low = readFourHex(pos + 8)
        if (isLowSurrogate(low)) {
          pos += 12
          return String.fromCharCode(unit, low)
        }
      }
      fail(`Invalid Unicode escape sequence: "${source.slice(pos, pos + 6)}".`, pos)
    }
    if (isLowSurrogate(unit)) {
      fail(`Invalid Unicode escape sequence: "${source.slice(pos, pos + 6)}".`, pos)
    }
    pos += 6
    return String.fromCharCode(unit)
  }

  function readFourHex(at: number): number {
    let code = 0
    for (let i = 0; i < 4; i++) {
      const digit = hexValue(source.charCodeAt(at + i))
      if (digit === -1) return -1
      code = code * 16 + digit
    }
    return code
  }

  function readString(): Token {
    const from = pos
    pos++
    let value = ""
    let chunk = pos
    for (;;) {
      const c = source.charCodeAt(pos)
      if (pos >= length || c === 10 || c === 13) fail("Unterminated string.", pos)
      if (c === 34) {
        value += source.slice(chunk, pos)
        pos++
        return make("String", from, pos, value)
      }
      if (c === 92) {
        value += source.slice(chunk, pos)
        value += readEscape()
        chunk = pos
      } else {
        checkCharacter("String")
      }
    }
  }

  function readBlockString(): Token {
    const from = pos
    const startLine = line
    const startColumn = from - lineStart + 1
    pos += 3
    const lines: string[] = []
    let current = ""
    let chunk = pos
    for (;;) {
      if (pos >= length) fail("Unterminated string.", pos)
      const c = source.charCodeAt(pos)
      if (c === 34 && source.charCodeAt(pos + 1) === 34 && source.charCodeAt(pos + 2) === 34) {
        lines.push(current + source.slice(chunk, pos))
        pos += 3
        break
      }
      if (c === 92 && source.startsWith('"""', pos + 1)) {
        current += source.slice(chunk, pos) + '"""'
        pos += 4
        chunk = pos
      } else if (c === 10 || c === 13) {
        lines.push(current + source.slice(chunk, pos))
        current = ""
        newline(c)
        chunk = pos
      } else {
        checkCharacter("String")
      }
    }
    count++
    if (count > maxTokens) fail(`Document contains more than ${maxTokens} tokens. Parsing aborted.`, from)
    return {
      kind: "BlockString",
      start: from,
      end: pos,
      line: startLine,
      column: startColumn,
      value: dedentBlockString(lines),
    }
  }

  function readToken(): Token {
    while (pos < length) {
      const c = source.charCodeAt(pos)
      switch (c) {
        case 0xfeff:
        case 9:
        case 32:
        case 44:
          pos++
          continue
        case 10:
        case 13:
          newline(c)
          continue
        case 35:
          pos++
          while (pos < length) {
            const cc = source.charCodeAt(pos)
            if (cc === 10 || cc === 13) break
            checkCharacter("comment")
          }
          continue
        case 46:
          if (source.charCodeAt(pos + 1) === 46 && source.charCodeAt(pos + 2) === 46) {
            pos += 3
            return make("...", pos - 3, pos)
          }
          pos++
          return make(".", pos - 1, pos)
        case 34:
          return source.charCodeAt(pos + 1) === 34 && source.charCodeAt(pos + 2) === 34
            ? readBlockString()
            : readString()
      }
      const punctuator = PUNCTUATORS.get(c)
      if (punctuator !== undefined) {
        pos++
        return make(punctuator, pos - 1, pos)
      }
      if (isNameStart(c)) {
        const from = pos
        pos++
        while (isNameContinue(source.charCodeAt(pos))) pos++
        return make("Name", from, pos, source.slice(from, pos))
      }
      if (isDigit(c) || c === 45) return readNumber()
      const code = describeChar(source, pos)
      fail(c < 0x20 || c === 0x7f ? `Invalid character: ${code}.` : `Unexpected character: ${code}.`, pos)
    }
    return make("<EOF>", length, length)
  }

  function advance(): Token {
    lexer.lastToken = lexer.token
    if (pending) {
      lexer.token = pending
      pending = undefined
    } else if (lexer.token.kind !== "<EOF>") {
      lexer.token = readToken()
    }
    return lexer.token
  }

  function lookahead(): Token {
    if (lexer.token.kind === "<EOF>") return lexer.token
    pending ??= readToken()
    return pending
  }

  return lexer
}
