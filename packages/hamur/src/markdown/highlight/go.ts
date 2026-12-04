import { isDigit, isLetter, isSpace, Tokens } from "./tokens.ts"

const KEYWORDS = new Set(
  "break default func interface select case defer go map struct chan else goto package switch const fallthrough if range type continue for import return var".split(
    " ",
  ),
)
const CONSTANTS = new Set(["true", "false", "nil", "iota"])
const TYPES = new Set(
  "bool byte complex64 complex128 error float32 float64 int int8 int16 int32 int64 rune string uint uint8 uint16 uint32 uint64 uintptr any comparable".split(
    " ",
  ),
)
const BUILTINS = new Set(
  "append cap clear close complex copy delete imag len make max min new panic print println real recover".split(" "),
)

const isName = (char: string | undefined): boolean =>
  isLetter(char) || isDigit(char) || char === "_" || (char !== undefined && char.charCodeAt(0) > 127)

/** Go: comments, interpreted and raw strings, runes, numbers, keywords, predeclared names and declarations. */
export function tokenizeGo(code: string, out: Tokens = new Tokens()): Tokens {
  const length = code.length
  let i = 0
  let previous = ""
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
      const close = code.indexOf("*/", i + 2)
      at = close === -1 ? length : close + 2
      out.push("comment", code.slice(i, at))
      seen = previous
    } else if (char === "`") {
      const close = code.indexOf("`", at)
      at = close === -1 ? length : close + 1
      out.push("string", code.slice(i, at))
    } else if (char === '"' || char === "'") {
      while (at < length && code[at] !== char && code[at] !== "\n") at += code[at] === "\\" ? 2 : 1
      at = Math.min(code[at] === char ? at + 1 : at, length)
      out.push("string", code.slice(i, at))
    } else if (isDigit(char) || (char === "." && isDigit(code[at]))) {
      const hex = code[i + 1] === "x" || code[i + 1] === "X"
      at = i
      while (
        isName(code[at]) ||
        code[at] === "." ||
        ((code[at] === "-" || code[at] === "+") &&
          (hex ? code[at - 1] === "p" || code[at - 1] === "P" : code[at - 1] === "e" || code[at - 1] === "E"))
      )
        at++
      out.push("number", code.slice(i, at))
    } else if (isLetter(char) || char === "_" || char.charCodeAt(0) > 127) {
      while (isName(code[at])) at++
      const word = code.slice(i, at)
      let next = at
      while (code[next] === " " || code[next] === "\t") next++
      const call = code[next] === "("
      if (previous === ".") out.push(call ? "function" : "property", word)
      else if (KEYWORDS.has(word)) out.push("keyword", word)
      else if (CONSTANTS.has(word)) out.push("constant", word)
      else if (previous === "func" && !call) out.push("function", word)
      else if (previous === "type") out.push("type", word)
      else if (TYPES.has(word)) out.push("type", word)
      else if (BUILTINS.has(word) && call) out.push("builtin", word)
      else if (call) out.push("function", word)
      else out.push(undefined, word)
      seen = previous === "." ? "name" : word
    } else {
      out.push(
        "()[]{},;.".includes(char) ? "punctuation" : "=<>+-*/%&|^!:~".includes(char) ? "operator" : undefined,
        char,
      )
      seen = char
    }
    previous = seen
    i = at
  }
  return out
}
