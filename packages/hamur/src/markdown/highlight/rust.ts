import { isDigit, isLetter, isSpace, Tokens } from "./tokens.ts"

const KEYWORDS = new Set(
  "as async await break const continue crate dyn else enum extern fn for if impl in let loop match mod move mut pub ref return self Self static struct super trait type unsafe use where while union macro_rules".split(
    " ",
  ),
)
const CONSTANTS = new Set(["true", "false"])
const PRIMITIVES = new Set("i8 i16 i32 i64 i128 isize u8 u16 u32 u64 u128 usize f32 f64 bool char str".split(" "))

const isName = (char: string | undefined): boolean => isLetter(char) || isDigit(char) || char === "_"

/** Rust: nested block comments, raw strings, chars and lifetimes, attributes, macros, numbers with suffixes and declarations. */
export function tokenizeRust(code: string, out: Tokens = new Tokens()): Tokens {
  const length = code.length
  let i = 0
  let previous = ""

  const quoted = (from: number): number => {
    let at = from + 1
    while (at < length && code[at] !== '"') at += code[at] === "\\" ? 2 : 1
    return Math.min(at + 1, length)
  }
  /** The index after the `'` that closes the char literal opening at `from`, an escape looks at most 12 characters ahead. */
  const charEnd = (from: number): number => {
    if (code[from + 1] !== "\\") return code[from + 2] === "'" && code[from + 1] !== "\n" ? from + 3 : -1
    for (let at = from + 3; at < Math.min(from + 12, length); at++) {
      if (code[at] === "'") return at + 1
      if (code[at] === "\n") return -1
    }
    return -1
  }
  const raw = (from: number): number => {
    let at = from
    while (code[at] === "#") at++
    if (code[at] !== '"') return -1
    const close = code.indexOf(`"${"#".repeat(at - from)}`, at + 1)
    return close === -1 ? length : close + 1 + (at - from)
  }

  while (i < length) {
    const char = code[i]!
    let at = i + 1
    let seen = ""
    if (isSpace(char)) {
      while (isSpace(code[at])) at++
      out.push(undefined, code.slice(i, at))
      seen = previous
    } else if (char === "/" && code[at] === "/") {
      at = code.indexOf("\n", i)
      if (at === -1) at = length
      out.push("comment", code.slice(i, at))
      seen = previous
    } else if (char === "/" && code[at] === "*") {
      let depth = 1
      at = i + 2
      while (at < length && depth > 0) {
        if (code[at] === "/" && code[at + 1] === "*") (depth++, (at += 2))
        else if (code[at] === "*" && code[at + 1] === "/") (depth--, (at += 2))
        else at++
      }
      out.push("comment", code.slice(i, at))
      seen = previous
    } else if (char === '"') {
      at = quoted(i)
      out.push("string", code.slice(i, at))
    } else if (char === "#" && (code[at] === "[" || (code[at] === "!" && code[at + 1] === "["))) {
      let depth = 0
      at = code[at] === "!" ? at + 1 : at
      while (at < length) {
        const next = code[at]!
        if (next === "[") depth++
        else if (next === "]" && --depth === 0) {
          at++
          break
        }
        at += next === '"' ? quoted(at) - at : 1
      }
      out.push("meta", code.slice(i, at))
    } else if (char === "'") {
      const end = charEnd(i)
      if (end !== -1) {
        at = end
        out.push("string", code.slice(i, at))
      } else if (isLetter(code[at]) || code[at] === "_") {
        while (isName(code[at])) at++
        out.push("meta", code.slice(i, at))
      } else out.push(undefined, char)
    } else if (isDigit(char)) {
      const hex = code[at] === "x" || code[at] === "X"
      at = i
      while (
        isName(code[at]) ||
        (code[at] === "." && isDigit(code[at + 1])) ||
        (code[at] === "." && !isName(code[at + 1]) && code[at + 1] !== ".") ||
        (!hex &&
          (code[at] === "-" || code[at] === "+") &&
          (code[at - 1] === "e" || code[at - 1] === "E") &&
          isDigit(code[at + 1]))
      )
        at++
      out.push("number", code.slice(i, at))
    } else if (isLetter(char) || char === "_") {
      while (isName(code[at])) at++
      let word = code.slice(i, at)
      const prefixed =
        (word === "r" || word === "br" || word === "b" || word === "c" || word === "cr") &&
        (code[at] === '"' || code[at] === "#" || (word === "b" && code[at] === "'"))
      const rawEnd = prefixed && word.endsWith("r") ? raw(at) : -1
      if (rawEnd !== -1) {
        at = rawEnd
        out.push("string", code.slice(i, at))
      } else if (prefixed && code[at] === '"') {
        at = quoted(at)
        out.push("string", code.slice(i, at))
      } else if (prefixed && code[at] === "'" && charEnd(at) !== -1) {
        at = charEnd(at)
        out.push("string", code.slice(i, at))
      } else if (code[at] === "!" && code[at + 1] !== "=" && previous !== "." && !KEYWORDS.has(word)) {
        at++
        word += "!"
        out.push("function", word)
      } else {
        let next = at
        while (code[next] === " " || code[next] === "\t") next++
        const call = code[next] === "(" || (code[next] === ":" && code[next + 1] === ":" && code[next + 2] === "<")
        if (previous === ".") out.push(call ? "function" : "property", word)
        else if (previous === "fn") out.push("function", word)
        else if (
          previous === "struct" ||
          previous === "enum" ||
          previous === "trait" ||
          previous === "type" ||
          previous === "union"
        )
          out.push("type", word)
        else if (CONSTANTS.has(word)) out.push("constant", word)
        else if (KEYWORDS.has(word)) out.push("keyword", word)
        else if (PRIMITIVES.has(word)) out.push("type", word)
        else if (call) out.push(/^[A-Z]/.test(word) ? "type" : "function", word)
        else if (/^[A-Z][A-Z\d_]+$/.test(word)) out.push("constant", word)
        else if (/^[A-Z]/.test(word)) out.push("type", word)
        else out.push(undefined, word)
        seen = previous === "." ? "name" : word
      }
    } else {
      out.push(
        "()[]{},;.".includes(char) ? "punctuation" : "=<>+-*/%&|^!:?@~".includes(char) ? "operator" : undefined,
        char,
      )
      seen = char
    }
    previous = seen
    i = at
  }
  return out
}
