import { isDigit, isLetter, isSpace, Tokens } from "./tokens.ts"

const KEYWORDS = new Set(
  "and as assert async await break class continue def del elif else except finally for from global if import in is lambda nonlocal not or pass raise return try while with yield match case".split(
    " ",
  ),
)
const CONSTANTS = new Set(["True", "False", "None", "Ellipsis", "NotImplemented", "__debug__"])
const BUILTINS = new Set(
  "abs all any ascii bin bool breakpoint bytearray bytes callable chr classmethod compile complex delattr dict dir divmod enumerate eval exec filter float format frozenset getattr globals hasattr hash help hex id input int isinstance issubclass iter len list locals map max memoryview min next object oct open ord pow print property range repr reversed round set setattr slice sorted staticmethod str sum super tuple type vars zip self cls".split(
    " ",
  ),
)
const PREFIX = /^(?:[rRbBuUfF]|[rR][bBfF]|[bBfF][rR])$/

const isName = (char: string | undefined): boolean =>
  isLetter(char) || isDigit(char) || char === "_" || (char !== undefined && char.charCodeAt(0) > 127)

/** Python 3: comments, strings with prefixes and triple quotes, decorators, numbers, keywords, builtins and definitions. */
export function tokenizePython(code: string, out: Tokens = new Tokens()): Tokens {
  const length = code.length
  let i = 0
  let previous = ""
  let fresh = true

  const string = (from: number): number => {
    const quote = code[from]!
    if (code.startsWith(quote.repeat(3), from)) {
      let at = from + 3
      for (;;) {
        const close = code.indexOf(quote.repeat(3), at)
        if (close === -1) return length
        let slashes = 0
        while (code[close - 1 - slashes] === "\\") slashes++
        if (slashes % 2 === 0) return close + 3
        at = close + 1
      }
    }
    let at = from + 1
    while (at < length && code[at] !== quote && code[at] !== "\n") at += code[at] === "\\" ? 2 : 1
    return Math.min(code[at] === quote ? at + 1 : at, length)
  }

  while (i < length) {
    const char = code[i]!
    let at = i + 1
    let seen = ""
    const first: boolean = fresh
    fresh = false
    if (isSpace(char)) {
      while (isSpace(code[at])) at++
      const space = code.slice(i, at)
      out.push(undefined, space)
      seen = previous
      fresh = first || space.includes("\n")
    } else if (char === "#") {
      at = code.indexOf("\n", i)
      if (at === -1) at = length
      out.push("comment", code.slice(i, at))
      seen = previous
    } else if (char === '"' || char === "'") {
      at = Math.min(string(i), length)
      out.push("string", code.slice(i, at))
    } else if (isDigit(char) || (char === "." && isDigit(code[at]))) {
      const hex = code[i + 1] === "x" || code[i + 1] === "X"
      at = i
      while (
        isName(code[at]) ||
        code[at] === "." ||
        (!hex && (code[at] === "-" || code[at] === "+") && (code[at - 1] === "e" || code[at - 1] === "E"))
      )
        at++
      out.push("number", code.slice(i, at))
    } else if (char === "@" && (isLetter(code[at]) || code[at] === "_") && first) {
      while (isName(code[at]) || code[at] === ".") at++
      out.push("meta", code.slice(i, at))
    } else if (isLetter(char) || char === "_" || char.charCodeAt(0) > 127) {
      while (isName(code[at])) at++
      const word = code.slice(i, at)
      if ((code[at] === '"' || code[at] === "'") && word.length <= 2 && PREFIX.test(word)) {
        at = Math.min(string(at), length)
        out.push("string", code.slice(i, at))
      } else {
        let next = at
        while (code[next] === " " || code[next] === "\t") next++
        const call = code[next] === "("
        if (previous === ".") out.push(call ? "function" : "property", word)
        else if (CONSTANTS.has(word)) out.push("constant", word)
        else if (previous === "def") out.push("function", word)
        else if (previous === "class") out.push("type", word)
        else if (KEYWORDS.has(word)) out.push("keyword", word)
        else if (BUILTINS.has(word)) out.push("builtin", word)
        else if (call) out.push(/^[A-Z]/.test(word) ? "type" : "function", word)
        else if (/^[A-Z][a-z\d]/.test(word) && /^\w+$/.test(word)) out.push("type", word)
        else out.push(undefined, word)
        seen = previous === "." ? "name" : word
      }
    } else {
      out.push(
        "()[]{},:;.".includes(char) ? "punctuation" : "=<>+-*/%&|^~!@".includes(char) ? "operator" : undefined,
        char,
      )
      seen = char
    }
    previous = seen
    i = at
  }
  return out
}
