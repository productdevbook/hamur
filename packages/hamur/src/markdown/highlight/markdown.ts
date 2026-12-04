import { finder, Tokens } from "./tokens.ts"

const FENCE = /^( {0,3})(`{3,}|~{3,})/

/** Markdown: headings, quotes, lists, rules, fences, tables and, inside a line, code spans, emphasis, links and autolinks. */
export function tokenizeMarkdown(code: string, out: Tokens = new Tokens()): Tokens {
  const length = code.length
  const find = finder(code)
  const failed = new Map<number, number>()
  let fence: { char: string; size: number } | undefined
  let start = 0
  while (start < length) {
    let end = code.indexOf("\n", start)
    if (end === -1) end = length
    const text = code.slice(start, end)
    if (fence) {
      const close = /^ {0,3}(`+|~+)[ \t]*$/.exec(text)
      if (close && close[1]![0] === fence.char && close[1]!.length >= fence.size) {
        out.push("punctuation", text)
        fence = undefined
      } else out.push(undefined, text)
    } else {
      const open = FENCE.exec(text)
      if (open && !(open[2]![0] === "`" && text.indexOf("`", open[0].length) !== -1)) {
        fence = { char: open[2]![0]!, size: open[2]!.length }
        out.push(undefined, open[1]!)
        out.push("punctuation", open[2]!)
        out.push("attribute", text.slice(open[0].length))
      } else blockLine(text, start, end)
    }
    if (end < length) out.push(undefined, "\n")
    start = end + 1
  }
  return out

  function blockLine(text: string, from: number, end: number): void {
    let at = 0
    while (text[at] === " ") at++
    out.push(undefined, text.slice(0, at))
    const heading = /^(#{1,6})(?: |$)/.exec(text.slice(at, at + 8))
    if (heading) {
      out.push("punctuation", heading[1]!)
      let next = at + heading[1]!.length
      out.push(undefined, text.slice(next, next + 1))
      out.push("keyword", text.slice(next + 1))
      return
    }
    if (/^([-*_])(?: *\1){2,} *$/.test(text.slice(at))) return void out.push("punctuation", text.slice(at))
    if (/^(=+|-+) *$/.test(text.slice(at))) return void out.push("punctuation", text.slice(at))
    while (text[at] === ">") {
      out.push("punctuation", ">")
      at++
      if (text[at] === " ") (out.push(undefined, " "), at++)
    }
    const marker = /^(?:[-+*]|\d{1,9}[.)])(?= |$)/.exec(text.slice(at, at + 12))
    if (marker) {
      out.push("punctuation", marker[0])
      at += marker[0].length
      const task = /^ \[[ xX]\](?= |$)/.exec(text.slice(at, at + 5))
      if (task) {
        out.push(undefined, " ")
        out.push("punctuation", task[0].slice(1))
        at += task[0].length
      }
    }
    inline(from + at, end)
  }

  function inline(from: number, end: number): void {
    let i = from
    let plain = i
    const flush = (to: number): void => void out.push(undefined, code.slice(plain, to))
    while (i < end) {
      const char = code[i]!
      let at = i + 1
      if (char === "\\" && i + 1 < end) {
        i += 2
        continue
      }
      if (char === "`") {
        let size = 1
        while (code[at] === "`") (at++, size++)
        const close = findRun(at, end, size)
        if (close !== -1) {
          flush(i)
          out.push("string", code.slice(i, close + size))
          plain = i = close + size
          continue
        }
        i = at
        continue
      }
      if (char === "*" || (char === "_" && !/\w/.test(code[i - 1] ?? " "))) {
        const double = code[at] === char
        const mark = double ? char + char : char
        const open = double ? at + 1 : at
        const close = code[open] === " " || open >= end ? -1 : find(mark, open)
        if (close !== -1 && close < end && code[close - 1] !== " ") {
          flush(i)
          out.push(double ? "keyword" : "variable", code.slice(i, close + mark.length))
          plain = i = close + mark.length
          continue
        }
        i = double ? at + 1 : at
        continue
      }
      if (char === "[" || (char === "!" && code[at] === "[")) {
        const open = char === "!" ? at : i
        const close = find("]", open + 1)
        if (close !== -1 && close < end && code[close + 1] === "(") {
          const stop = find(")", close + 2)
          if (stop !== -1 && stop < end) {
            flush(i)
            out.push("punctuation", code.slice(i, open + 1))
            out.push("function", code.slice(open + 1, close))
            out.push("punctuation", "](")
            out.push("string", code.slice(close + 2, stop))
            out.push("punctuation", ")")
            plain = i = stop + 1
            continue
          }
        }
      }
      if (char === "<") {
        const close = find(">", at)
        if (close !== -1 && close < end && /^<(?:https?:\/\/|mailto:)[^\s<>]*>$/.test(code.slice(i, close + 1))) {
          flush(i)
          out.push("string", code.slice(i, close + 1))
          plain = i = close + 1
          continue
        }
      }
      i = at
    }
    flush(end)
  }

  function findRun(from: number, end: number, size: number): number {
    if (failed.get(size) === end) return -1
    let at = find("`", from)
    while (at !== -1 && at < end) {
      let stop = at
      while (code[stop] === "`") stop++
      if (stop - at === size) return at
      at = find("`", stop)
    }
    failed.set(size, end)
    return -1
  }
}
