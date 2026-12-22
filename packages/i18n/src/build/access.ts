import { createRouteRules, type HamurContext, type RouteRecord, type RouteRule } from "hamur/kit"
import { createMatcher, expandOptional, optionalForms, type RouteTable } from "../runtime/match.ts"

const KEYS = ["basicAuth", "ipRestriction"] as const

type Access = Pick<RouteRule, (typeof KEYS)[number]>

function accessOf(value: HamurContext["routeRules"][string] | undefined): Access {
  const access: Access = {}
  for (const key of KEYS) {
    const found = Array.isArray(value) ? value.find((entry) => entry[key] !== undefined)?.[key] : value?.[key]
    if (found !== undefined) Object.assign(access, { [key]: found })
  }
  return access
}

const prefixed = (code: string, path: string) => `/${code}${path === "/" ? "" : path}`

const flatten = (records: RouteRecord[]): RouteRecord[] =>
  records.flatMap((record) => [record, ...flatten(record.children)])

/** A page pattern with its static text lower-cased and its params as they are. */
const lowerStatic = (path: string) =>
  path.replace(/\\.|:[A-Za-z_]\w*|[^\\:]+/g, (part) => (part.startsWith(":") ? part : part.toLowerCase()))

/**
 * The `basicAuth` and `ipRestriction` rules of each locale's address of a page, from the rules of its own path: a rule on `/admin`
 * also holds for `/de/admin`, the default locale's `/en/admin` and a path of `i18n.pages` such as `/de/verwaltung`. A key that
 * sets the rule itself keeps its own. `caseSensitive` is `app.caseSensitive`: with `false` a key names its page in any case.
 */
export function localeAccessRules(
  rules: HamurContext["routeRules"],
  originals: RouteRecord[],
  table: RouteTable,
  defaultLocale: string,
  caseSensitive: boolean,
): Record<string, RouteRule> {
  const picked = Object.entries(rules).flatMap(([key, value]) => {
    const access = accessOf(value)
    return Object.keys(access).length ? [[key, access] as const] : []
  })
  const out: Record<string, RouteRule> = {}
  if (!picked.length) return out
  /** A key as another one that matches the same paths writes it; a constraint keeps its case, which its expression reads. */
  const folded = (key: string) =>
    caseSensitive
      ? key
      : key.replace(/\([^/]*\)|[^(]+|\(/g, (part) => (part.startsWith("(") ? part : part.toLowerCase()))
  const written = new Map<string, Access>()
  for (const [key, access] of picked) written.set(folded(key), { ...written.get(folded(key)), ...access })
  const add = (key: string, access: Access) => {
    const own = written.get(folded(key)) ?? {}
    for (const name of KEYS)
      if (access[name] !== undefined && own[name] === undefined && out[key]?.[name] === undefined)
        Object.assign((out[key] ??= {}), { [name]: access[name] })
  }
  const split = (key: string) => ({ method: key.slice(0, key.indexOf("/")), path: key.slice(key.indexOf("/")) })
  for (const [key, access] of picked) {
    const { method, path } = split(key)
    for (const code of table.copies) add(`${method}${prefixed(code, path)}`, access)
  }

  const records = flatten(originals)
  const cased = (path: string) => (caseSensitive ? path : path.toLowerCase())
  const own = (path: string, code: string, localized: string) =>
    cased(localized) === cased(path) || cased(localized) === cased(prefixed(code, path))
  const lists = [table.routes, table.aliases ?? {}]
  const compiled = createRouteRules(Object.fromEntries(picked), caseSensitive)
  /** A rule pattern keeps an optional param last, so a page or a copy with one before other segments gets a rule per form. */
  const pairs = (path: string, localized: string): [path: string, localized: string][] => {
    const forms = optionalForms(path)
    const copies = optionalForms(localized)
    const split = expandOptional(path).length > 1 || expandOptional(localized).length > 1
    return split && forms && copies ? forms.map((form, index) => [form, copies[index]!]) : [[path, localized]]
  }
  for (const record of records)
    for (const list of lists)
      for (const [code, address] of Object.entries(list[record.name] ?? {})) {
        if (table.missing?.[record.name]?.includes(code)) continue
        for (const [path, localized] of pairs(record.path, address)) {
          const access = accessOf(compiled.match(path).rule)
          if (Object.keys(access).length && !own(path, code, localized)) add(localized, access)
        }
      }

  const source = createMatcher({
    copies: [],
    routes: Object.fromEntries(
      records.map((record) => [
        record.name,
        { [defaultLocale]: caseSensitive ? record.path : lowerStatic(record.path) },
      ]),
    ),
  })
  const builders = lists.map((routes) => createMatcher({ copies: [], routes }))
  for (const [key, access] of picked) {
    const { method, path } = split(key)
    const found = /[:*]/.test(path) ? undefined : source.matchPath(cased(path))
    if (!found) continue
    for (const [index, builder] of builders.entries())
      for (const code of Object.keys(lists[index]![found.name] ?? {})) {
        if (table.missing?.[found.name]?.includes(code)) continue
        const localized = builder.buildPath(found.name, code, found.params)
        if (!own(path, code, localized)) add(`${method}${localized}`, access)
      }
  }
  return out
}
