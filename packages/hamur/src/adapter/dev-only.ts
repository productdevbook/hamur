import { applyEdits, bodyOf, dropUnusedImports, findCalls, identifiers, mask, type Edit } from "../build/source-scan.ts"

const escape = (text: string) => text.replace(/[\\^$.*+?()[\]{}|/-]/g, "\\$&")
const lines = (text: string) => text.replace(/[^\n]/g, "")

/** The local names under which `source` imports `DevOnly` from `adapter`. */
function localNames(source: string, adapter: string): string[] {
  const names: string[] = []
  for (const found of source.matchAll(
    new RegExp(`import\\s*\\{([^}]*)\\}\\s*from\\s*["']${escape(adapter)}["']`, "g"),
  )) {
    for (const part of found[1]!.split(",")) {
      const specifier = part.trim()
      if (!specifier || specifier.startsWith("type ")) continue
      const [imported, local = imported] = specifier.split(/\s+as\s+/).map((name) => name.trim())
      if (imported === "DevOnly") names.push(local!)
    }
  }
  return names
}

const IMPORT = /^import\s+(?!type\b)([^"';]*?)\s+from\s+(["'][^"']+["']);?[ \t]*$/gm

/** Removes the default and named imports in `names` that no other text of `source` mentions; a mention in a string or comment keeps the import. */
function dropImports(source: string, names: ReadonlySet<string>): string {
  const body = source.replace(IMPORT, (statement) => " ".repeat(statement.length))
  const used = (name: string) => new RegExp(`(?<![\\w$.])${escape(name)}(?![\\w$])`).test(body)
  return source.replace(IMPORT, (statement, clause: string, specifier: string) => {
    if (clause.includes("*")) return statement
    const brace = /\{([^}]*)\}/.exec(clause)
    const head = clause
      .replace(/\{[^}]*\}/, "")
      .replace(/,/g, "")
      .trim()
    const named = (brace?.[1] ?? "")
      .split(",")
      .map((part) => part.trim())
      .filter(Boolean)
    const localOf = (part: string) =>
      part
        .split(/\s+as\s+/)
        .pop()!
        .replace(/^type\s+/, "")
        .trim()
    const keptHead = head && (!names.has(head) || used(head)) ? head : ""
    const keptNamed = named.filter(
      (part) => part.startsWith("type ") || !names.has(localOf(part)) || used(localOf(part)),
    )
    if (keptHead === head && keptNamed.length === named.length) return statement
    if (!keptHead && !keptNamed.length) return ""
    return `import ${[keptHead, keptNamed.length ? `{ ${keptNamed.join(", ")} }` : ""].filter(Boolean).join(", ")} from ${specifier};`
  })
}

/**
 * The production build: removes the code that `DevOnly` would render only under `import.meta.dev`, in a module
 * that imports `DevOnly` from `adapter`. `"markup"` empties the children of each `<DevOnly …>…</DevOnly>` element
 * (react, preact, solid) and `"call"` turns the first argument of `DevOnly(fn, …)` into `undefined` (html); the imports
 * that only the removed code used go with it. Returns `source` itself when nothing changes.
 */
export function dropDevOnly(source: string, adapter: string, syntax: "markup" | "call"): string {
  return stripChildren(source, adapter, syntax)
}

/** The MDX caller already hides fenced examples. Markdown prose is not JavaScript around a JSX expression. */
export function dropMdxChildren(source: string, adapter: string): string {
  return stripChildren(source, adapter, "mdx")
}

function stripChildren(source: string, adapter: string, syntax: "markup" | "call" | "mdx"): string {
  if (!source.includes("DevOnly")) return source
  const names = localNames(source, adapter)
  if (!names.length) return source
  const edits: Edit[] = []
  const removed: string[] = []
  if (syntax !== "call") {
    const masked = syntax === "mdx" ? source : mask(source, { jsx: true })
    let at = 0
    for (const found of masked.matchAll(new RegExp(`<(?:${names.map(escape).join("|")})(?![\\w$.:-])`, "g"))) {
      if (found.index < at) continue
      const body = bodyOf(masked, found[0].slice(1), found.index)
      if (!body || !source.slice(body.start, body.end).trim()) continue
      const text = source.slice(body.start, body.end)
      edits.push({ start: body.start, end: body.end, text: lines(text) })
      removed.push(text)
      at = body.end
    }
  } else {
    const masked = mask(source, { jsx: false })
    for (const call of findCalls(masked, names.map(escape))) {
      let end = call.close
      for (let i = call.open + 1, depth = 0; i < call.close; i++) {
        const char = masked[i]!
        if ("([{".includes(char)) depth++
        else if (")]}".includes(char)) depth--
        else if (char === "," && depth === 0) {
          end = i
          break
        }
      }
      const text = source.slice(call.open + 1, end)
      if (text.trim() === "undefined" || !text.trim()) continue
      edits.push({ start: call.open + 1, end, text: `undefined${lines(text)}` })
      removed.push(text)
    }
  }
  if (!edits.length) return source
  const dropped = new Set(removed.flatMap((text) => [...identifiers(text)]))
  const next = applyEdits(source, edits)
  return syntax === "call" ? dropUnusedImports(next, dropped, false) : dropImports(next, dropped)
}
