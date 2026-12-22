import { compilePattern, fillRewrite, matchRule, pathSegments, type CompiledPattern } from "../shared/route-rules.ts"
import { rewriteQuery } from "../shared/rewrite-query.ts"
import type { ClientCondition, ClientPaths, ClientRuleEntry } from "./client-paths.ts"

interface CompiledCondition {
  type: ClientCondition["type"]
  key?: string
  test?: RegExp
}

interface CompiledEntry {
  redirect: boolean
  has: CompiledCondition[]
  missing: CompiledCondition[]
}

const compileCondition = (condition: ClientCondition): CompiledCondition =>
  condition.type === "server"
    ? { type: "server" }
    : {
        type: condition.type,
        ...(condition.type === "query" ? { key: condition.key } : {}),
        ...(condition.value === undefined ? {} : { test: new RegExp(`^(?:${condition.value})$`) }),
      }

const compileEntry = (entry: ClientRuleEntry): CompiledEntry => ({
  redirect: entry.redirect === true,
  has: (entry.has ?? []).map(compileCondition),
  missing: (entry.missing ?? []).map(compileCondition),
})

/** Whether the condition holds for `url`, as the server tests the request; undefined when the client cannot know. */
function holdsFor(condition: CompiledCondition, url: URL | undefined): boolean | undefined {
  if (!url || condition.type === "server") return undefined
  if (condition.type === "host") return condition.test!.test(url.hostname)
  const values = url.searchParams.getAll(condition.key!)
  return condition.test ? values.some((value) => condition.test!.test(value)) : values.length > 0
}

function appliesTo(entry: CompiledEntry, url: URL | undefined): boolean | undefined {
  let known = true
  for (const condition of entry.has) {
    const held = holdsFor(condition, url)
    if (held === false) return false
    if (held === undefined) known = false
  }
  for (const condition of entry.missing) {
    const held = holdsFor(condition, url)
    if (held === true) return false
    if (held === undefined) known = false
  }
  return known || undefined
}

/** True unless the entries surely choose no redirect for `url`: the first entry that applies is the key's rule. */
function mayRedirect(entries: CompiledEntry[], url: URL | undefined): boolean {
  for (const entry of entries) {
    const applies = appliesTo(entry, url)
    if (applies === false) continue
    if (entry.redirect) return true
    if (applies) return false
  }
  return false
}

function matchesRule(rules: CompiledPattern[], path: string): boolean {
  if (!rules.length) return false
  const { raw, decoded } = pathSegments(path)
  return rules.some((rule) => matchRule(rule, decoded, raw) !== undefined)
}

export function compileRules(paths: ClientPaths) {
  const pattern = (text: string) => compilePattern(text, paths.caseSensitive !== false)
  const proxy = paths.proxy.map(pattern)
  const redirect = paths.redirect.map((key) => {
    const entries = paths.redirectWhen?.[key]
    return { pattern: pattern(key), ...(entries ? { entries: entries.map(compileEntry) } : {}) }
  })
  const prerender = (paths.prerender ?? []).map((entry) => {
    const reads = !entry.startsWith("!")
    return { pattern: pattern(reads ? entry : entry.slice(1)), reads }
  })
  const rewrite = (paths.rewrite ?? []).map(([key, target]) => ({ pattern: pattern(key), target })).reverse()
  return {
    proxy: (path: string) => matchesRule(proxy, path),
    redirect(path: string, url?: URL) {
      if (!redirect.length) return false
      const { raw, decoded } = pathSegments(path)
      return redirect.some(
        ({ pattern, entries }) =>
          matchRule(pattern, decoded, raw) !== undefined && (!entries || mayRedirect(entries, url)),
      )
    },
    prerender(path: string) {
      if (!prerender.length) return false
      const { raw, decoded } = pathSegments(path)
      return prerender.findLast(({ pattern }) => matchRule(pattern, decoded, raw) !== undefined)?.reads === true
    },
    rewrite(path: string, search: string) {
      if (!rewrite.length) return undefined
      const { raw, decoded } = pathSegments(path)
      for (const { pattern, target } of rewrite) {
        const hit = matchRule(pattern, decoded, raw)
        if (hit === undefined) continue
        return target === null ? null : rewriteQuery(fillRewrite(target, hit.rest.join("/"), hit.params), search)
      }
      return undefined
    },
  }
}
