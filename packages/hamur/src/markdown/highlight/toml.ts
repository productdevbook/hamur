import { isDigit, isLetter, isSpace, Tokens } from "./tokens.ts"

const isKey = (char: string | undefined): boolean => isLetter(char) || isDigit(char) || char === "_" || char === "-"
const CONSTANTS = new Set(["true", "false", "inf", "nan", "+inf", "-inf", "+nan", "-nan"])

/** TOML: table headers, keys (bare, quoted, dotted), basic, literal and multi-line strings, numbers, dates, arrays and inline tables. */
export function tokenizeToml(code: string, out: Tokens = new Tokens()): Tokens {
  const length = code.length
  const stack: string[] = []
  let key = true
  let i = 0

  const string = (from: number): number => {
    const quote = code[from]!
    const long = code.startsWith(quote.repeat(3), from)
    let at = from + (long ? 3 : 1)
    if (long) {
      const close = code.indexOf(quote.repeat(3), at)
      if (close === -1) return length
      at = close + 3
      while (code[at] === quote && at < close + 5) at++
      return at
    }
    while (at < length && code[at] !== quote && code[at] !== "\n") at += quote === '"' && code[at] === "\\" ? 2 : 1
    return Math.min(code[at] === quote ? at + 1 : at, length)
  }

  while (i < length) {
    const char = code[i]!
    let at = i + 1
    if (char === "\n") {
      out.push(undefined, char)
      if (stack.length === 0) key = true
    } else if (isSpace(char)) {
      while (isSpace(code[at]) && code[at] !== "\n") at++
      out.push(undefined, code.slice(i, at))
    } else if (char === "#") {
      at = code.indexOf("\n", i)
      if (at === -1) at = length
      out.push("comment", code.slice(i, at))
    } else if (key && stack.length === 0 && char === "[") {
      const double = code[i + 1] === "["
      out.push("punctuation", double ? "[[" : "[")
      at = i + (double ? 2 : 1)
      let end = at
      while (end < length && code[end] !== "]" && code[end] !== "\n" && code[end] !== "#") end++
      let name = end
      while (name > at && (code[name - 1] === " " || code[name - 1] === "\t")) name--
      out.push("type", code.slice(at, name))
      out.push(undefined, code.slice(name, end))
      at = end
      while (code[at] === "]") at++
      out.push("punctuation", code.slice(end, at))
      key = false
    } else if (key) {
      if (char === '"' || char === "'") {
        at = string(i)
        out.push("property", code.slice(i, at))
      } else if (isKey(char)) {
        while (isKey(code[at])) at++
        out.push("property", code.slice(i, at))
      } else if (char === "=") {
        out.push("operator", char)
        key = false
      } else if (char === "}") {
        stack.pop()
        key = false
        out.push("punctuation", char)
      } else {
        out.push(char === "." ? "punctuation" : undefined, char)
      }
    } else if (char === '"' || char === "'") {
      at = string(i)
      out.push("string", code.slice(i, at))
    } else if (char === "[" || char === "{") {
      stack.push(char)
      key = char === "{"
      out.push("punctuation", char)
    } else if (char === "]" || char === "}") {
      stack.pop()
      key = false
      out.push("punctuation", char)
    } else if (char === ",") {
      key = stack.at(-1) === "{"
      out.push("punctuation", char)
    } else if (isKey(char) || char === "+" || char === "." || char === ":") {
      while (isKey(code[at]) || code[at] === "+" || code[at] === "." || code[at] === ":") at++
      if (code[at] === " " && isDigit(code[at + 1]) && isDigit(code[i]) && code[i + 4] === "-") {
        at++
        while (isKey(code[at]) || code[at] === "+" || code[at] === "." || code[at] === ":") at++
      }
      const word = code.slice(i, at)
      out.push(
        CONSTANTS.has(word)
          ? "constant"
          : isDigit(word[word[0] === "+" || word[0] === "-" ? 1 : 0])
            ? "number"
            : undefined,
        word,
      )
    } else {
      out.push(undefined, char)
    }
    i = at
  }
  return out
}
