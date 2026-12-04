import { isDigit, isLetter, isSpace, Tokens, type TokenKind } from "./tokens.ts"

export interface ScriptDialect {
  ts: boolean
  jsx: boolean
}

const KEYWORDS = new Set([
  "break",
  "case",
  "catch",
  "class",
  "const",
  "continue",
  "debugger",
  "default",
  "delete",
  "do",
  "else",
  "export",
  "extends",
  "finally",
  "for",
  "function",
  "if",
  "import",
  "in",
  "instanceof",
  "let",
  "new",
  "return",
  "super",
  "switch",
  "this",
  "throw",
  "try",
  "typeof",
  "var",
  "void",
  "while",
  "with",
  "yield",
  "await",
])
/** Keywords that are also names: a word followed by `:` or `?:` is a property or a label, not the keyword. */
const CONTEXTUAL = new Set(["async", "of", "get", "set", "static", "from", "as"])
const TS_CONTEXTUAL = new Set([
  "type",
  "interface",
  "enum",
  "declare",
  "namespace",
  "module",
  "abstract",
  "implements",
  "private",
  "public",
  "protected",
  "readonly",
  "keyof",
  "infer",
  "is",
  "asserts",
  "satisfies",
  "override",
  "unique",
  "global",
  "accessor",
])
const TS_TYPES = new Set(["string", "number", "boolean", "any", "unknown", "never", "object", "symbol", "bigint"])
const CONSTANTS = new Set(["true", "false", "null", "undefined", "NaN", "Infinity"])
const BUILTINS = new Set([
  "console",
  "globalThis",
  "window",
  "document",
  "Math",
  "JSON",
  "Reflect",
  "Intl",
  "Atomics",
  "process",
  "Bun",
])
/** After these keywords an expression starts, so `/` opens a regular expression and `<` a JSX tag. */
const EXPRESSION_AFTER = new Set([
  "return",
  "typeof",
  "instanceof",
  "in",
  "of",
  "new",
  "delete",
  "void",
  "throw",
  "case",
  "do",
  "else",
  "yield",
  "await",
  "extends",
])
const NAMES_TYPE = new Set(["class", "interface", "type", "enum", "extends", "implements", "new", "namespace"])
const NAMES_VARIABLE = new Set(["const", "let", "var"])
const OPERATORS = "+-*%=&|^!~?<>:/"
const PUNCTUATION = "()[];,."

type Frame =
  | { mode: "code"; braces: number; close?: "template" | "jsx" }
  | { mode: "template" }
  | { mode: "tag"; closing: boolean; named: boolean }
  | { mode: "children" }

const isWordStart = (char: string | undefined): boolean =>
  isLetter(char) || char === "_" || char === "$" || (char !== undefined && char.charCodeAt(0) > 127)
const isWord = (char: string | undefined): boolean => isWordStart(char) || isDigit(char)
const isTagName = (char: string | undefined): boolean => isWord(char) || char === "-" || char === ":" || char === "."

/** A linear scanner for JavaScript and TypeScript, with JSX when `dialect.jsx`: every step consumes input, and nesting is an explicit stack. */
export function tokenizeScript(code: string, dialect: ScriptDialect, out: Tokens = new Tokens()): Tokens {
  const stack: Frame[] = [{ mode: "code", braces: 0 }]
  const length = code.length
  let i = 0
  let last: { kind: TokenKind | undefined; text: string } | undefined
  let role: TokenKind | undefined
  let regexFrom = 0

  const emit = (kind: TokenKind | undefined, text: string): void => {
    out.push(kind, text)
    last = { kind, text }
  }
  const expressionStart = (): boolean => {
    if (!last) return true
    if (last.kind === "operator") return true
    if (last.kind === "punctuation") return !")]}".includes(last.text.at(-1)!)
    if (last.kind === "keyword") return EXPRESSION_AFTER.has(last.text)
    return false
  }
  const nextChar = (from: number): string | undefined => {
    let at = from
    while (code[at] === " " || code[at] === "\t") at++
    return code[at]
  }
  const afterNames = (from: number): string => {
    let at = from
    while (code[at] === " " || code[at] === "\t") at++
    return code.slice(at, at + 2)
  }
  const quoted = (from: number, quote: string, multiline: boolean): number => {
    let at = from + 1
    while (at < length) {
      const char = code[at]!
      if (char === "\\" && !multiline) at += 2
      else if (char === quote) return at + 1
      else if (char === "\n" && !multiline) return at
      else at++
    }
    return length
  }
  const leaveMarkup = (): void => {
    if (stack.at(-1)!.mode === "code") last = { kind: "tag", text: "" }
  }

  while (i < length) {
    const frame = stack.at(-1)!
    const char = code[i]!

    if (frame.mode === "template") {
      let at = i
      while (at < length && code[at] !== "`" && !(code[at] === "$" && code[at + 1] === "{"))
        at += code[at] === "\\" ? 2 : 1
      at = Math.min(at, length)
      emit("string", code.slice(i, at))
      i = at
      if (i >= length) break
      if (code[i] === "`") {
        emit("string", "`")
        stack.pop()
        i++
      } else {
        emit("punctuation", "${")
        stack.push({ mode: "code", braces: 0, close: "template" })
        i += 2
      }
      continue
    }

    if (frame.mode === "children") {
      if (char === "{") {
        emit("punctuation", "{")
        stack.push({ mode: "code", braces: 0, close: "jsx" })
        i++
      } else if (char === "<" && (code[i + 1] === "/" || code[i + 1] === ">" || isWordStart(code[i + 1]))) {
        emit("punctuation", "<")
        stack.push({ mode: "tag", closing: false, named: false })
        i++
      } else {
        let at = i + 1
        while (at < length && code[at] !== "{" && code[at] !== "<") at++
        emit(undefined, code.slice(i, at))
        i = at
      }
      continue
    }

    if (frame.mode === "tag") {
      if (isSpace(char)) {
        let at = i + 1
        while (isSpace(code[at])) at++
        out.push(undefined, code.slice(i, at))
        i = at
      } else if (char === "/" && code[i + 1] === ">") {
        emit("punctuation", "/>")
        stack.pop()
        leaveMarkup()
        i += 2
      } else if (char === "/" && !frame.named) {
        emit("punctuation", "/")
        frame.closing = true
        i++
      } else if (char === ">") {
        emit("punctuation", ">")
        stack.pop()
        if (!frame.closing) stack.push({ mode: "children" })
        else if (stack.at(-1)?.mode === "children") stack.pop()
        leaveMarkup()
        i++
      } else if (char === "{") {
        emit("punctuation", "{")
        stack.push({ mode: "code", braces: 0, close: "jsx" })
        i++
      } else if (char === '"' || char === "'") {
        const end = quoted(i, char, true)
        emit("string", code.slice(i, end))
        i = end
      } else if (char === "=") {
        emit("operator", "=")
        i++
      } else if (isTagName(char)) {
        let at = i + 1
        while (isTagName(code[at])) at++
        emit(frame.named ? "attribute" : "tag", code.slice(i, at))
        frame.named = true
        i = at
      } else {
        emit(undefined, char)
        i++
      }
      continue
    }

    if (isSpace(char)) {
      let at = i + 1
      while (isSpace(code[at])) at++
      out.push(undefined, code.slice(i, at))
      i = at
      continue
    }
    if (char === "/" && code[i + 1] === "/") {
      let at = code.indexOf("\n", i)
      if (at === -1) at = length
      out.push("comment", code.slice(i, at))
      i = at
      continue
    }
    if (char === "/" && code[i + 1] === "*") {
      const close = code.indexOf("*/", i + 2)
      const at = close === -1 ? length : close + 2
      out.push("comment", code.slice(i, at))
      i = at
      continue
    }
    if (char === '"' || char === "'") {
      const end = quoted(i, char, false)
      role = undefined
      emit("string", code.slice(i, end))
      i = end
      continue
    }
    if (char === "`") {
      role = undefined
      emit("string", "`")
      stack.push({ mode: "template" })
      i++
      continue
    }
    if (char === "/" && i >= regexFrom && expressionStart()) {
      let at = i + 1
      let inClass = false
      while (at < length && code[at] !== "\n" && (inClass || code[at] !== "/")) {
        if (code[at] === "\\") at++
        else if (code[at] === "[") inClass = true
        else if (code[at] === "]") inClass = false
        at++
      }
      if (at < length && code[at] === "/") {
        at++
        while (isLetter(code[at])) at++
        role = undefined
        emit("regexp", code.slice(i, at))
        i = at
        continue
      }
      // One failed try per line keeps the scan linear: a later `/` on the line is division.
      regexFrom = at
    }
    if (isDigit(char) || (char === "." && isDigit(code[i + 1]))) {
      const at = number(code, i)
      role = undefined
      emit("number", code.slice(i, at))
      i = at
      continue
    }
    if (char === "#" && isWordStart(code[i + 1])) {
      let at = i + 2
      while (isWord(code[at])) at++
      role = undefined
      emit("property", code.slice(i, at))
      i = at
      continue
    }
    if (char === "@" && isWordStart(code[i + 1])) {
      let at = i + 2
      while (isWord(code[at]) || (code[at] === "." && isWordStart(code[at + 1]))) at++
      emit("meta", code.slice(i, at))
      i = at
      continue
    }
    if (isWordStart(char)) {
      let at = i + 1
      while (isWord(code[at])) at++
      const word = code.slice(i, at)
      const call = nextChar(at) === "("
      const label = (): boolean => {
        const after = afterNames(at)
        return (after[0] === ":" && after[1] !== ":") || after === "?:"
      }
      let kind: TokenKind | undefined
      if (last?.kind === "punctuation" && last.text === ".") kind = call ? "function" : "property"
      else if (role) kind = role
      else if (CONSTANTS.has(word)) kind = "constant"
      else if (
        KEYWORDS.has(word) ||
        ((CONTEXTUAL.has(word) || (dialect.ts && TS_CONTEXTUAL.has(word))) && !label() && !call)
      )
        kind = "keyword"
      else if (dialect.ts && TS_TYPES.has(word)) kind = "type"
      else if (call) kind = "function"
      else if (BUILTINS.has(word)) kind = "builtin"
      else if (/^[A-Z][A-Z\d_]+$/.test(word)) kind = "constant"
      else if (/^[A-Z]/.test(word)) kind = "type"
      role =
        kind === "keyword"
          ? NAMES_TYPE.has(word)
            ? "type"
            : NAMES_VARIABLE.has(word)
              ? "variable"
              : word === "function"
                ? "function"
                : undefined
          : undefined
      emit(kind, word)
      i = at
      continue
    }
    role = undefined
    if (frame.mode === "code" && char === "{") {
      frame.braces++
      emit("punctuation", "{")
      i++
      continue
    }
    if (frame.mode === "code" && char === "}") {
      emit("punctuation", "}")
      if (frame.braces > 0) frame.braces--
      else if (frame.close) stack.pop()
      i++
      continue
    }
    if (char === "<" && dialect.jsx && expressionStart() && (code[i + 1] === ">" || isWordStart(code[i + 1]))) {
      emit("punctuation", "<")
      stack.push({ mode: "tag", closing: false, named: false })
      i++
      continue
    }
    if (char === "." && code[i + 1] === "." && code[i + 2] === ".") {
      emit("operator", "...")
      i += 3
      continue
    }
    if (OPERATORS.includes(char)) emit("operator", char)
    else if (PUNCTUATION.includes(char)) emit("punctuation", char)
    else emit(undefined, char)
    i++
  }
  return out
}

/** The end of a numeric literal: hex, octal and binary, separators, a fraction, an exponent and the `n` suffix. */
export function number(code: string, from: number): number {
  let at = from
  if (code[at] === "0" && /[xXoObB]/.test(code[at + 1] ?? "")) {
    at += 2
    while (/[\da-fA-F_]/.test(code[at] ?? "")) at++
  } else {
    while (isDigit(code[at]) || code[at] === "_") at++
    if (code[at] === "." && isDigit(code[at + 1])) {
      at++
      while (isDigit(code[at]) || code[at] === "_") at++
    }
    if (
      (code[at] === "e" || code[at] === "E") &&
      (isDigit(code[at + 1]) || ((code[at + 1] === "+" || code[at + 1] === "-") && isDigit(code[at + 2])))
    ) {
      at += 2
      while (isDigit(code[at])) at++
    }
  }
  if (code[at] === "n") at++
  return at
}
