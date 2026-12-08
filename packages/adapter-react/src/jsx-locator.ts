const ATTRIBUTE = "data-hamur-src"
const CONTROL = new Set(["if", "for", "while", "switch", "catch", "with"])
const HOST_TAG = /^[a-z][a-z0-9-]*$/
const FUNCTION = /^(?:export\s+)?(default\s+)?(?:async\s+)?function\s*\*?\s*([A-Za-z_$][\w$]*)?\s*(?:<[^>(]*>)?\s*\(/gm
const ARROW_DECLARATION =
  /^(?:export\s+)?(?:const|let|var)\s+[A-Z][\w$]*\s*(?::[^=\n]+)?=\s*(?:(?:React\.)?(?:memo|forwardRef)\s*\(\s*)?(?:async\s+)?/gm
const DEFAULT_ARROW = /^export\s+default\s+(?:async\s+)?(?=\(|[A-Za-z_$][\w$]*\s*=>)/gm
const FUNCTION_EXPRESSION = /function\s*\*?\s*[\w$]*\s*(?:<[^>(]*>)?\s*\(/y
const BLOCK_AFTER_PARAMS = /\s*(?::[^{;]*?)?\s*\{/y
const ARROW_AFTER_PARAMS = /\s*(?::[^=]*?)?=>\s*/y
const BARE_ARROW = /[A-Za-z_$][\w$]*\s*=>\s*/y

/** The index after the string, comment or template that starts at `i`, or `i` when none does. */
function skip(source: string, i: number): number {
  const char = source[i]
  if (char === "/" && source[i + 1] === "/") {
    const end = source.indexOf("\n", i)
    return end === -1 ? source.length : end
  }
  if (char === "/" && source[i + 1] === "*") {
    const end = source.indexOf("*/", i + 2)
    return end === -1 ? source.length : end + 2
  }
  if (char === '"' || char === "'") {
    let j = i + 1
    while (j < source.length && source[j] !== char && source[j] !== "\n") j += source[j] === "\\" ? 2 : 1
    return source[j] === char ? j + 1 : j
  }
  if (char === "`") {
    let j = i + 1
    while (j < source.length && source[j] !== "`") {
      if (source[j] === "\\") j += 2
      else if (source[j] === "$" && source[j + 1] === "{") {
        const end = matching(source, j + 1)
        j = end === -1 ? source.length : end + 1
      } else j++
    }
    return j + 1
  }
  return i
}

/** Pairs of indexes (start, end) of the strings, comments and template text in `source[from, to)`; the code in a `${}` is left out. */
function inertRanges(source: string, from: number, to: number, out: number[]): number[] {
  for (let i = from; i < to;) {
    if (source[i] === "`") {
      i = templateRanges(source, i, out)
      continue
    }
    const next = skip(source, i)
    if (next !== i) {
      out.push(i, next)
      i = next
    } else i++
  }
  return out
}

/** Adds the text parts of the template that starts at `at`, scans its `${}` as code, and returns the index after it. */
function templateRanges(source: string, at: number, out: number[]): number {
  let start = at
  let j = at + 1
  while (j < source.length && source[j] !== "`") {
    if (source[j] === "\\") j += 2
    else if (source[j] === "$" && source[j + 1] === "{") {
      out.push(start, j + 2)
      const end = matching(source, j + 1)
      if (end === -1) return source.length
      inertRanges(source, j + 2, end, out)
      start = end
      j = end + 1
    } else j++
  }
  out.push(start, Math.min(j + 1, source.length))
  return j + 1
}

/** Whether `index` lies in a string, comment or template text of the sorted `ranges`. */
function isInert(ranges: number[], index: number): boolean {
  let low = 0
  let high = ranges.length / 2 - 1
  while (low <= high) {
    const mid = (low + high) >> 1
    if (ranges[mid * 2]! > index) high = mid - 1
    else if (ranges[mid * 2 + 1]! <= index) low = mid + 1
    else return true
  }
  return false
}

/** The index of the bracket that closes the one at `open`, or -1. */
function matching(source: string, open: number): number {
  const up = source[open]!
  const down = up === "(" ? ")" : up === "{" ? "}" : "]"
  let depth = 0
  for (let i = open; i < source.length;) {
    const next = skip(source, i)
    if (next !== i) {
      i = next
      continue
    }
    if (source[i] === up) depth++
    else if (source[i] === down && --depth === 0) return i
    i++
  }
  return -1
}

/** Whether the `{` at `at` opens a function body, as opposed to a block, an object or a JSX expression. */
function opensFunction(source: string, at: number): boolean {
  let j = at - 1
  while (j >= 0 && /\s/.test(source[j]!)) j--
  if (source[j] === ">" && source[j - 1] === "=") return true
  if (source[j] !== ")") return false
  let depth = 0
  for (; j >= 0; j--) {
    if (source[j] === ")") depth++
    else if (source[j] === "(" && --depth === 0) break
  }
  const word = /([\w$]+)\s*$/.exec(source.slice(Math.max(0, j - 40), j))?.[1]
  return word === undefined || !CONTROL.has(word)
}

/** The index after each `return` in the function body that opens at `open`, leaving out the returns of nested functions. */
function returnsOf(source: string, open: number, close: number): number[] {
  const found: number[] = []
  const nested: boolean[] = []
  let depth = 0
  for (let i = open + 1; i < close;) {
    const next = skip(source, i)
    if (next !== i) {
      i = next
      continue
    }
    const char = source[i]!
    if (char === "{") {
      const fn = opensFunction(source, i)
      nested.push(fn)
      if (fn) depth++
    } else if (char === "}") {
      if (nested.pop()) depth--
    } else if (
      depth === 0 &&
      char === "r" &&
      source.startsWith("return", i) &&
      !/[\w$.]/.test(source[i - 1] ?? "") &&
      !/[\w$]/.test(source[i + 6] ?? "")
    ) {
      found.push(i + 6)
      i += 6
      continue
    }
    i++
  }
  return found
}

/** The `<` and the end of the name when a host element starts at `from`, past whitespace and opening parentheses. */
function hostRoot(source: string, from: number): { start: number; nameEnd: number } | undefined {
  let i = from
  while (/[\s(]/.test(source[i] ?? "")) i++
  if (source[i] !== "<") return undefined
  const name = /^<([A-Za-z][\w.:-]*)(?=[\s/>])/.exec(source.slice(i, i + 80))?.[1]
  return name !== undefined && HOST_TAG.test(name) ? { start: i, nameEnd: i + 1 + name.length } : undefined
}

/** From `at`, a function's body: where its roots are searched. */
function rootsFrom(source: string, at: number): Array<{ start: number; nameEnd: number }> {
  const block = /\s*/y
  block.lastIndex = at
  block.exec(source)
  const start = block.lastIndex
  if (source[start] !== "{") {
    const root = hostRoot(source, start)
    return root ? [root] : []
  }
  const close = matching(source, start)
  if (close === -1) return []
  return returnsOf(source, start, close).flatMap((index) => hostRoot(source, index) ?? [])
}

/** The place after the parameters of a function that starts at `at`: its body, or `undefined` when `at` is not a function. */
function bodyAt(source: string, at: number): number | undefined {
  if (source.startsWith("function", at)) {
    FUNCTION_EXPRESSION.lastIndex = at
    if (!FUNCTION_EXPRESSION.test(source)) return undefined
    return afterParams(source, FUNCTION_EXPRESSION.lastIndex - 1, BLOCK_AFTER_PARAMS)
  }
  if (source[at] === "(") return afterParams(source, at, ARROW_AFTER_PARAMS)
  BARE_ARROW.lastIndex = at
  return BARE_ARROW.test(source) ? BARE_ARROW.lastIndex : undefined
}

function afterParams(source: string, open: number, next: RegExp): number | undefined {
  const close = matching(source, open)
  if (close === -1) return undefined
  next.lastIndex = close + 1
  if (!next.test(source)) return undefined
  return next === BLOCK_AFTER_PARAMS ? next.lastIndex - 1 : next.lastIndex
}

/**
 * The source locator: adds `data-hamur-src="<file>:<line>:<column>"` to the host element each component of
 * `source` returns from its own body (a capitalised function or arrow, a default export, `memo` and `forwardRef`
 * around one); the position is the element's `<`, 1-based. Insertions stay on their line, so no line moves.
 */
export function locateJsx(source: string, file: string): string {
  if (!source.includes("<")) return source
  const starts: number[] = []
  const inert = inertRanges(source, 0, source.length, [])
  for (const match of source.matchAll(FUNCTION)) {
    if (isInert(inert, match.index)) continue
    if (match[1] === undefined && !/^[A-Z]/.test(match[2] ?? "")) continue
    const body = afterParams(source, match.index + match[0].length - 1, BLOCK_AFTER_PARAMS)
    if (body !== undefined) starts.push(body)
  }
  for (const pattern of [ARROW_DECLARATION, DEFAULT_ARROW]) {
    for (const match of source.matchAll(pattern)) {
      if (isInert(inert, match.index)) continue
      const body = bodyAt(source, match.index + match[0].length)
      if (body !== undefined) starts.push(body)
    }
  }
  const roots = new Map<number, { start: number; nameEnd: number }>()
  for (const start of starts) for (const root of rootsFrom(source, start)) roots.set(root.start, root)
  if (roots.size === 0) return source
  const lineStarts = [0]
  for (let i = source.indexOf("\n"); i !== -1; i = source.indexOf("\n", i + 1)) lineStarts.push(i + 1)
  let out = ""
  let last = 0
  for (const { start, nameEnd } of [...roots.values()].sort((a, b) => a.start - b.start)) {
    if (
      source
        .slice(nameEnd, nameEnd + 200)
        .split(">", 1)[0]!
        .includes(ATTRIBUTE)
    )
      continue
    let low = 0
    let high = lineStarts.length - 1
    while (low < high) {
      const mid = (low + high + 1) >> 1
      if (lineStarts[mid]! <= start) low = mid
      else high = mid - 1
    }
    out += `${source.slice(last, nameEnd)} ${ATTRIBUTE}="${file}:${low + 1}:${start - lineStarts[low]! + 1}"`
    last = nameEnd
  }
  return out + source.slice(last)
}
