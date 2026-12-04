import { Tokens } from "./tokens.ts"

/** A unified diff: file headers, hunk headers and `+`/`-` lines; `classes` has `line-added` or `line-removed` for each changed line. */
export function scanDiff(code: string): { tokens: Tokens; classes: Array<"line-added" | "line-removed" | undefined> } {
  const out = new Tokens()
  const classes: Array<"line-added" | "line-removed" | undefined> = []
  const length = code.length
  let hunk = false
  let start = 0
  while (start < length) {
    let end = code.indexOf("\n", start)
    if (end === -1) end = length
    const text = code.slice(start, end)
    const first = text[0]
    let change: "line-added" | "line-removed" | undefined
    if (
      text.startsWith("diff ") ||
      text.startsWith("index ") ||
      text.startsWith("new file") ||
      text.startsWith("deleted file") ||
      text.startsWith("similarity ") ||
      text.startsWith("rename ") ||
      text.startsWith("old mode") ||
      text.startsWith("new mode")
    ) {
      hunk = false
      out.push("meta", text)
    } else if (!hunk && (text.startsWith("--- ") || text.startsWith("+++ "))) {
      out.push("meta", text)
    } else if (first === "@" && text.startsWith("@@")) {
      hunk = true
      const close = text.indexOf("@@", 2)
      if (close === -1) out.push("meta", text)
      else {
        out.push("meta", text.slice(0, close + 2))
        out.push("function", text.slice(close + 2))
      }
    } else if (first === "+" || first === "-") {
      change = first === "+" ? "line-added" : "line-removed"
      out.push("operator", first)
      out.push(undefined, text.slice(1))
    } else out.push(undefined, text)
    classes.push(change)
    if (end < length) out.push(undefined, "\n")
    start = end + 1
  }
  return { tokens: out, classes }
}
