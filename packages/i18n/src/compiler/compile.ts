import { compileMf2Catalog } from "./mf2.ts"
import { MessageSyntaxError, parseMessage, type MessageNode } from "./parse.ts"
import { DiagnosticError } from "hamur/kit"
import { HAMUR_E5807 } from "../diagnostics/HAMUR_E5807.ts"
import { HAMUR_E5808 } from "../diagnostics/HAMUR_E5808.ts"

export type ArgKind = "text" | "number" | "date" | "select"

export interface CompileOptions {
  /** The file a key came from, for error and warning text. */
  file?: string | ((key: string) => string)
  /** Gets each warning; the default drops them. */
  warn?: (text: string) => void
  /** The message syntax; default `"mf1"`. */
  syntax?: "mf1" | "mf2"
}

export interface CompiledCatalog {
  code: string
  args: Record<string, Record<string, ArgKind>>
  /** The tag names of each message that has tags, in order of first use. */
  tags: Record<string, string[]>
}

interface Scope {
  pound: string | undefined
  state: { used: boolean }
  depth: number
}

const q = JSON.stringify

function hasTag(nodes: MessageNode[]): boolean {
  return nodes.some(
    (node) =>
      node.type === "tag" ||
      ((node.type === "plural" || node.type === "select") && node.cases.some(({ body }) => hasTag(body))),
  )
}

function collectTags(nodes: MessageNode[], into: Set<string>): void {
  for (const node of nodes) {
    if (node.type === "tag") {
      into.add(node.name)
      collectTags(node.children, into)
    } else if (node.type === "plural" || node.type === "select")
      for (const { body } of node.cases) collectTags(body, into)
  }
}

function categoriesOf(language: string, type: "cardinal" | "ordinal"): Set<string> {
  return new Set(new Intl.PluralRules(language, { type }).resolvedOptions().pluralCategories)
}

/** The module text of one locale (`export default { key: string | (a, f) => string }`, no import) and the argument kinds of each message. */
export function compileCatalog(
  messages: Record<string, string>,
  language: string,
  options: CompileOptions = {},
): CompiledCatalog {
  if (options.syntax === "mf2") return compileMf2Catalog(messages, language, options)
  const entries: string[] = []
  const args: Record<string, Record<string, ArgKind>> = {}
  const tags: Record<string, string[]> = {}
  const helpers = { g: false, v: false, j: false, m: false }
  const where = (key: string) => {
    const file = typeof options.file === "function" ? options.file(key) : (options.file ?? `locales/${language}.json`)
    return `${file} ${q(key)}`
  }
  const cardinal = categoriesOf(language, "cardinal")
  const ordinal = categoriesOf(language, "ordinal")

  for (const [key, source] of Object.entries(messages)) {
    let nodes: MessageNode[]
    try {
      nodes = parseMessage(source)
    } catch (error) {
      if (error instanceof MessageSyntaxError)
        throw new DiagnosticError(HAMUR_E5807, { cause: error.message }, { at: where(key) })
      throw error
    }
    const kinds: Record<string, ArgKind> = {}
    const use = (name: string, kind: ArgKind) => {
      const known = kinds[name]
      if (known === undefined || known === "text") kinds[name] = kind
      else if (kind !== "text" && known !== kind)
        throw new DiagnosticError(
          HAMUR_E5808,
          { name: q(name), known, kind },
          {
            at: where(key),
          },
        )
    }
    const ref = (name: string) => {
      helpers.g = true
      return `g(a, ${q(name)})`
    }

    const emit = (list: MessageNode[], scope: Scope): string[] =>
      list.map((node): string => {
        switch (node.type) {
          case "text":
            return q(node.value)
          case "pound":
            scope.state.used = true
            return scope.pound!
          case "arg":
            use(node.name, "text")
            helpers.v = true
            return `v(${ref(node.name)}, f)`
          case "number": {
            use(node.name, "number")
            const opts = {
              decimal: "{}",
              integer: "{ maximumFractionDigits: 0 }",
              percent: '{ style: "percent" }',
              currency: `{ style: "currency", currency: ${q(node.currency)} }`,
              skeleton: q(node.options),
            }[node.style]
            if (node.scale === undefined) return `f.n(${ref(node.name)}, ${opts})`
            helpers.m = true
            return `f.n(m(${ref(node.name)}, ${node.scale}), ${opts})`
          }
          case "tag":
            return `{ tag: ${q(node.name)}, children: ${join(node.children, scope)} }`
          case "date":
            use(node.name, "date")
            return `f.d(${ref(node.name)}, { ${node.kind === "date" ? "dateStyle" : "timeStyle"}: ${q(node.style)} })`
          case "select": {
            use(node.name, "select")
            const cases = node.cases.map(
              ({ key: label, body }) =>
                `${q(label)}: ${caseBody(body, { pound: scope.pound, state: scope.state, depth: scope.depth }, false)}`,
            )
            return `f.s(${ref(node.name)}, { ${cases.join(", ")} })`
          }
          case "plural": {
            use(node.name, "number")
            const known = node.ordinal ? ordinal : cardinal
            for (const { key: label } of node.cases) {
              if (label.startsWith("=") || label === "other" || known.has(label)) continue
              options.warn?.(`${where(key)}: plural case ${q(label)} never applies to ${language}`)
            }
            const cases = node.cases.map(({ key: label, body }) => {
              const own: Scope = { pound: `c${scope.depth}`, state: { used: false }, depth: scope.depth + 1 }
              return `${q(label)}: ${caseBody(body, own, true)}`
            })
            return `f.p(${ref(node.name)}, ${node.offset}, { ${cases.join(", ")} }, ${node.ordinal})`
          }
        }
      })

    const join = (list: MessageNode[], scope: Scope): string => {
      helpers.j = true
      return `J(${emit(list, scope).join(", ")})`
    }

    const caseBody = (body: MessageNode[], scope: Scope, takesCount: boolean): string => {
      const parts = emit(body, scope)
      let text = parts.length === 0 ? '""' : parts.join(" + ")
      if (hasTag(body)) {
        helpers.j = true
        text = `J(${parts.join(", ")})`
      }
      if (body.every((node) => node.type === "text")) return text
      return takesCount && scope.state.used ? `(${scope.pound}) => ${text}` : `() => ${text}`
    }

    const top: Scope = { pound: undefined, state: { used: false }, depth: 0 }
    const rich = hasTag(nodes)
    const parts = emit(nodes, top)
    args[key] = kinds
    if (rich) {
      const names = new Set<string>()
      collectTags(nodes, names)
      tags[key] = [...names]
      helpers.j = true
    }
    const dynamic = nodes.some((node) => node.type !== "text")
    const body = rich ? `J(${parts.join(", ")})` : parts.length ? parts.join(" + ") : '""'
    entries.push(`  ${q(key)}: ${dynamic ? `(a, f) => ${body}` : body},`)
  }

  const lines: string[] = []
  if (helpers.g)
    lines.push('const g = (a, k) => (k in a && Object.hasOwn(a, k) && a[k] !== undefined ? a[k] : "{" + k + "}");')
  if (helpers.v)
    lines.push(
      'const v = (x, f) => (typeof x === "number" || typeof x === "bigint" ? f.n(x) : x instanceof Date ? f.d(x) : String(x));',
    )
  if (helpers.j) lines.push("const J = (...p) => p.flat();")
  if (helpers.m) lines.push('const m = (x, s) => (typeof x === "number" || typeof x === "bigint" ? Number(x) * s : x);')
  lines.push(entries.length ? `export default {\n${entries.join("\n")}\n};` : "export default {};")
  return { code: `${lines.join("\n")}\n`, args, tags }
}
