import { tokenize, type Token } from "../packages/hamur/src/scan/tokens.ts"
import { experimentalTag, tierOf, type StabilityManifest, type Tier } from "./lib/stability.ts"

export interface ApiSnapshot {
  manifest: StabilityManifest
  /** The text of the package's `api-report.d.ts`. */
  report: string
}

export interface ApiChange {
  specifier: string
  /** The changed name of the entry; absent when the entry itself is gone. */
  name?: string
  kind: "removed" | "changed"
  tier: Exclude<Tier, "internal">
}

interface Statement {
  name: string
  exported: boolean
  experimental: boolean
  tokens: string[]
}

const STATEMENT = /^ {2}(?:export|declare|abstract|class|const|enum|function|interface|let|module|namespace|type|var)\b/
const HEAD = new Set(["export", "default", "declare", "abstract"])
const OPEN = new Set(["{", "(", "[", "${"])
const CLOSE = new Set(["}", ")", "]"])
const ANGLE: Record<string, number> = { "<": 1, ">": -1, ">>": -2, ">>>": -3 }
const JOINS_NEXT = new Set([";", ",", "(", "[", "{", "${", "<", "=", ":", "?", "|", "&", "=>", ".", "extends", "keyof"])
const JOINS_BEFORE = new Set([";", ",", ")", "]", "}", ">", ">>", ">>>", "=", ":", "?", "|", "&", "=>", ".", "extends"])
const LEADS_UNION = new Set(["=", ":", "(", "[", "<", ",", "=>", "?", "extends"])

/** The tokens of a declaration without what the formatter alone decides: line breaks, trailing commas, a leading `|`, the paths of its files and a library file's `.js`. */
function normalized(tokens: Token[]): string[] {
  const out: string[] = []
  const open: string[] = []
  tokens.forEach((token, i) => {
    let value = token.type === "string" ? JSON.stringify(token.value) : token.value
    const before = out.at(-1)
    if (token.type === "string" && (before === "from" || (before === "(" && out.at(-2) === "import")))
      value = token.value.startsWith(".") ? '"."' : JSON.stringify(token.value.replace(/\.js$/, ""))
    if (token.nl && open.at(-1) === "{" && before && !JOINS_NEXT.has(before) && !JOINS_BEFORE.has(value)) out.push(";")
    if ((CLOSE.has(value) || value === ">") && (before === "," || before === ";")) out.pop()
    if ((value === "|" || value === "&") && before && LEADS_UNION.has(before)) return
    if (OPEN.has(value)) open.push(value)
    else if (CLOSE.has(value)) open.pop()
    if (value === ";" && i === tokens.length - 1) return
    out.push(value)
  })
  return out[0] === "export" ? out.slice(1) : out
}

function nameOf(tokens: Token[]): string {
  let i = 0
  while (HEAD.has(tokens[i]?.value ?? "")) {
    if (tokens[i]!.value === "default") return "default"
    i++
  }
  const first = tokens[i]?.value
  if (first === "*") return tokens[i + 1]?.value === "as" ? tokens[i + 2]!.value : `* from "${tokens[i + 2]?.value}"`
  if (first === "{") return tokens[tokens.findIndex((token) => token.value === "}") - 1]!.value
  return tokens[first === "const" && tokens[i + 1]?.value === "enum" ? i + 2 : i + 1]!.value
}

/** The statements of each entry by name, as `bun fmt` writes them: one starts at a line with two spaces and a keyword. */
function readReport(report: string): Map<string, Map<string, Statement[]>> {
  const entries = new Map<string, Map<string, Statement[]>>()
  let entry = new Map<string, Statement[]>()
  let own = false
  let scope = ""
  let experimental = false
  let lines: string[] = []
  const flush = () => {
    if (!lines.length) return
    const tokens = tokenize(lines.join("\n"))
    const name = `${nameOf(tokens)}${scope}`
    const statement = {
      name,
      exported: scope !== "" || tokens[0]!.value === "export",
      experimental,
      tokens: normalized(tokens),
    }
    entry.set(name, [...(entry.get(name) ?? []), statement])
    lines = []
    experimental = false
  }
  for (const line of report.split("\n")) {
    const specifier = /^\/\/ (\S+)$/.exec(line)?.[1]
    if (specifier) {
      flush()
      entry = new Map()
      entries.set(specifier, entry)
      own = true
      continue
    }
    const block = /^declare (?:module ("[^"]+")|global) \{/.exec(line)
    if (block) {
      flush()
      scope = own ? "" : ` in ${block[1] ?? "global"}`
      own = false
      continue
    }
    if (line.startsWith("}")) flush()
    else if (/^ {2}\/\*\*/.test(line)) {
      flush()
      experimental = experimentalTag(line) !== undefined
    } else if (STATEMENT.test(line)) {
      flush()
      lines.push(line)
    } else if (lines.length) lines.push(line)
  }
  flush()
  return entries
}

/** The end of the optional member or parameter that starts at `from`, before what separates it from the next one; with `value`, a readonly member need not be optional. */
function addedEnd(tokens: string[], from: number, value: boolean): number | undefined {
  const readonly = tokens[from] === "readonly" && ![":", "?", "("].includes(tokens[from + 1] ?? "")
  let i = readonly ? from + 1 : from
  if (!/^[\w$"]/.test(tokens[i] ?? "")) return undefined
  i++
  if (tokens[i] === "?") i++
  else if (!readonly || !value) return undefined
  if (![":", "(", "<"].includes(tokens[i] ?? "")) return undefined
  let depth = 0
  let angle = 0
  for (; i < tokens.length; i++) {
    const token = tokens[i]!
    if (depth === 0 && angle === 0 && (token === ";" || token === "," || CLOSE.has(token))) return i
    if (OPEN.has(token)) depth++
    else if (CLOSE.has(token)) depth--
    else if (depth === 0) angle += ANGLE[token] ?? 0
  }
  return undefined
}

/**
 * Whether `after` is `before` with nothing but optional members, and optional parameters after the last one, added. A constant may
 * also gain readonly members outside its functions: the package gives them and an app only reads them.
 */
export function onlyAdds(before: string[], after: string[]): boolean {
  const constant = before[0] === "const"
  const open: string[] = []
  let i = 0
  let j = 0
  while (i < before.length || j < after.length) {
    const token = after[j]
    if (before[i] === token) {
      if (OPEN.has(token!)) open.push(token!)
      else if (CLOSE.has(token!)) open.pop()
      i++
      j++
      continue
    }
    const inside = open.at(-1)
    // A member before one that is `readonly` too differs only from its name on.
    if (inside === "{" && after[j - 1] === "readonly" && before[i - 1] === "readonly") {
      i--
      j--
    }
    const last = after[j - 1]
    const value = constant && !open.includes("(")
    if (inside === "{" && (last === "{" || last === ";")) {
      const end = addedEnd(after, j, value)
      if (end === undefined) return false
      j = after[end] === ";" ? end + 1 : end
    } else if ((inside === "{" && before[i] === "}") || (inside === "(" && before[i] === ")")) {
      const separator = inside === "{" ? ";" : ","
      if (after[j] !== separator && last !== inside) return false
      const end = addedEnd(after, after[j] === separator ? j + 1 : j, value)
      if (end === undefined) return false
      j = end
    } else return false
  }
  return true
}

/**
 * What a release after `before` takes from an app: the names and entries that are gone, and the declarations that changed by more
 * than `onlyAdds` allows. A type no name of its entry exports counts when it changed, since the names that use it
 * accept or return it.
 */
export function apiChanges(before: ApiSnapshot, after: ApiSnapshot): ApiChange[] {
  const next = readReport(after.report)
  const changes: ApiChange[] = []
  const { name: pkg = "" } = before.manifest
  for (const [specifier, names] of readReport(before.report)) {
    const key = `.${specifier.slice(pkg.length)}`
    const entryTier = tierOf(before.manifest, key)
    if (entryTier === "internal") continue
    const entry = next.get(specifier)
    if (!entry) {
      changes.push({ specifier, kind: "removed", tier: entryTier })
      continue
    }
    const tier = (statement: Statement) =>
      entryTier === "experimental" || statement.experimental ? "experimental" : "stable"
    const demoted = entryTier === "stable" && tierOf(after.manifest, key) !== "stable"
    for (const [name, was] of names) {
      const now = entry.get(name) ?? []
      const gone = was.some((statement) => statement.exported) && !now.some((statement) => statement.exported)
      if (!gone && !now.length) continue
      const lost = gone
        ? was
        : was.filter(
            (old) =>
              !now.some(
                (statement) =>
                  onlyAdds(old.tokens, statement.tokens) &&
                  (tier(old) === "experimental" || (!demoted && !statement.experimental)),
              ),
          )
      if (!lost.length) continue
      changes.push({
        specifier,
        name,
        kind: gone ? "removed" : "changed",
        tier: lost.some((statement) => tier(statement) === "stable") ? "stable" : "experimental",
      })
    }
  }
  return changes
}

export const labelOf = ({ specifier, name }: ApiChange): string =>
  name === undefined ? specifier : `${specifier} ${name}`

/** One line for each entry with a change, for the changelog. */
export function describeChanges(changes: readonly ApiChange[]): string[] {
  const entries = new Map<string, ApiChange[]>()
  for (const change of changes) entries.set(change.specifier, [...(entries.get(change.specifier) ?? []), change])
  return [...entries].map(([specifier, list]) => {
    const names = (kind: ApiChange["kind"]) =>
      list
        .filter((change) => change.kind === kind && change.name !== undefined)
        .map((change) => `\`${change.name}\`${change.tier === "experimental" ? " (experimental)" : ""}`)
    const [entry] = list.filter((change) => change.name === undefined)
    if (entry) return `Removed the entry \`${specifier}\`${entry.tier === "experimental" ? " (experimental)" : ""}`
    const parts = [
      ["removed", names("removed")],
      ["changed", names("changed")],
    ] as const
    const text = parts.flatMap(([kind, all]) => (all.length ? [`${kind} ${all.join(", ")}`] : [])).join("; ")
    return `Declarations of \`${specifier}\`: ${text}`
  })
}
