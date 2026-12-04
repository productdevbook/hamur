import { number } from "./script.ts"
import { isDigit, isLetter, isSpace, Tokens } from "./tokens.ts"

const CONSTANTS = new Set(["true", "false", "null"])

/** JSON with comments: a string before `:` is a property. */
export function tokenizeJson(code: string, out: Tokens = new Tokens()): Tokens {
  const length = code.length
  let i = 0
  while (i < length) {
    const char = code[i]!
    let at = i + 1
    if (isSpace(char)) {
      while (isSpace(code[at])) at++
      out.push(undefined, code.slice(i, at))
    } else if (char === "/" && code[i + 1] === "/") {
      at = code.indexOf("\n", i)
      if (at === -1) at = length
      out.push("comment", code.slice(i, at))
    } else if (char === "/" && code[i + 1] === "*") {
      const close = code.indexOf("*/", i + 2)
      at = close === -1 ? length : close + 2
      out.push("comment", code.slice(i, at))
    } else if (char === '"') {
      while (at < length && code[at] !== '"' && code[at] !== "\n") at += code[at] === "\\" ? 2 : 1
      if (code[at] === '"') at++
      at = Math.min(at, length)
      let next = at
      while (isSpace(code[next])) next++
      out.push(code[next] === ":" ? "property" : "string", code.slice(i, at))
    } else if (isDigit(char) || (char === "-" && isDigit(code[i + 1]))) {
      at = number(code, char === "-" ? i + 1 : i)
      out.push("number", code.slice(i, at))
    } else if (isLetter(char)) {
      while (isLetter(code[at])) at++
      const word = code.slice(i, at)
      out.push(CONSTANTS.has(word) ? "constant" : undefined, word)
    } else {
      out.push("{}[],:".includes(char) ? "punctuation" : undefined, char)
    }
    i = at
  }
  return out
}
