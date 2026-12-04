import { tokenizeBash } from "./bash.ts"
import { Tokens } from "./tokens.ts"

const PROMPT = /^[\w.@:~/-]*[$#%>] /

/** A terminal transcript: lines that start with a prompt are shell commands, the other lines are output. */
export function tokenizeShellSession(code: string, out: Tokens = new Tokens()): Tokens {
  const length = code.length
  let continued = false
  let start = 0
  while (start < length) {
    let end = code.indexOf("\n", start)
    if (end === -1) end = length
    const text = code.slice(start, end)
    const prompt = continued ? undefined : PROMPT.exec(text.slice(0, 80))
    if (prompt || continued) {
      const skip = prompt ? prompt[0].length : 0
      out.push("punctuation", text.slice(0, skip))
      tokenizeBash(text.slice(skip), out)
      continued = text.endsWith("\\")
    } else out.push(undefined, text)
    if (end < length) out.push(undefined, "\n")
    start = end + 1
  }
  return out
}
