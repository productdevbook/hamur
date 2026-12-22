/** The rules of `hamur audit` about search engines and accessibility, in the order their findings are listed. */
export const SEO_RULES = [
  "title-missing",
  "description-missing",
  "title-duplicate",
  "description-duplicate",
  "description-length",
  "lang-missing",
  "canonical-missing",
  "img-alt-missing",
  "h1-count",
  "noindex-in-sitemap",
] as const

/** The rules of `hamur audit` about loading, in the order their findings are listed, after the `seo` ones. */
export const PERF_RULES = [
  "img-size-missing",
  "img-oversized",
  "img-format",
  "img-lazy-first",
  "public-file-revalidated",
  "blocking-script",
  "stylesheet-third-party",
  "stylesheet-inlinable",
  "first-load-js",
  "third-party-cache",
  "third-party-unreachable",
] as const

export type AuditRule = (typeof SEO_RULES)[number] | (typeof PERF_RULES)[number]

export const auditRules = (): AuditRule[] => [...SEO_RULES, ...PERF_RULES]

const nameOf = (entry: string): string => (entry.startsWith("!") ? entry.slice(1) : entry)

function rulesOf(name: string): readonly AuditRule[] {
  if (name === "seo") return SEO_RULES
  if (name === "perf") return PERF_RULES
  return auditRules().filter((rule) => rule === name)
}

/** The name an entry of a rule list holds, without its `!`, when it is neither a group nor a rule. */
export function unknownAuditRule(entry: string): string | undefined {
  const name = nameOf(entry)
  return rulesOf(name).length === 0 ? name : undefined
}

/** The rules a list selects: those of its groups and names, or every rule when it only negates, without the negated ones. */
export function selectAuditRules(entries: readonly string[]): Set<AuditRule> {
  const named = entries.filter((entry) => !entry.startsWith("!"))
  const selected = new Set(named.length === 0 ? auditRules() : named.flatMap(rulesOf))
  for (const entry of entries)
    if (entry.startsWith("!")) for (const rule of rulesOf(nameOf(entry))) selected.delete(rule)
  return selected
}
