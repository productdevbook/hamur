import { relative } from "node:path"
import {
  DiagnosticError,
  addAppPlugin,
  addRouteRules,
  addRouteMiddleware,
  addTemplate,
  createResolver,
  diagnostic,
  extendPages,
  runtimeName,
  slashPath,
  useLogger,
  type RouteRecord,
  type HamurContext,
} from "hamur/kit"
import { expandOptional, parsePagePath, parsePattern, type RouteTable, type Segment } from "../runtime/match.ts"
import type { ResolvedI18nOptions } from "../types.ts"
import { localeAccessRules } from "./access.ts"
import { HAMUR_E5816 } from "../diagnostics/HAMUR_E5816.ts"
import { HAMUR_E5817 } from "../diagnostics/HAMUR_E5817.ts"
import { HAMUR_E5818 } from "../diagnostics/HAMUR_E5818.ts"
import { HAMUR_E5819 } from "../diagnostics/HAMUR_E5819.ts"
import { HAMUR_E5820 } from "../diagnostics/HAMUR_E5820.ts"
import { HAMUR_E5821 } from "../diagnostics/HAMUR_E5821.ts"
import { HAMUR_W5832 } from "../diagnostics/HAMUR_W5832.ts"

const SEPARATOR = "___"

type ParamKind = "param" | "optional" | "catchAll" | "optionalCatchAll"

function paramsOf(segments: Segment[]): { name: string; kind: ParamKind }[] {
  return segments.flatMap((segment) => {
    if (segment.kind === "static") return []
    if (segment.kind === "mixed")
      return segment.parts.flatMap((part) =>
        typeof part === "string"
          ? []
          : [{ name: part.param, kind: part.optional ? ("optional" as const) : ("param" as const) }],
      )
    return [{ name: segment.name, kind: segment.kind }]
  })
}

const signature = (segments: Segment[]) =>
  paramsOf(segments)
    .map(({ name, kind }) => `${name}:${kind}`)
    .sort()
    .join(",")

function shapeOf(path: string): string {
  const parts = parsePattern(path).map((segment) => {
    if (segment.kind === "static") return segment.text
    if (segment.kind === "mixed")
      return segment.parts.map((part) => (typeof part === "string" ? part : part.optional ? "\0?\0" : "\0")).join("")
    return { param: ":", optional: ":?", catchAll: "**", optionalCatchAll: "**?" }[segment.kind]
  })
  return `/${parts.join("/")}`
}

function flatten(records: RouteRecord[], ancestors: string[] = []): { record: RouteRecord; ancestors: string[] }[] {
  return records.flatMap((record) => [...flatten(record.children, [...ancestors, record.name]), { record, ancestors }])
}

function tableOf(records: RouteRecord[], options: ResolvedI18nOptions, copies: string[]): RouteTable {
  const table: RouteTable = { copies, routes: {}, aliases: {} }
  for (const { record } of flatten(records)) {
    const index = record.name.indexOf(SEPARATOR)
    const base = index === -1 ? record.name : record.name.slice(0, index)
    const code = index === -1 ? options.defaultLocale : record.name.slice(index + SEPARATOR.length)
    const own =
      index !== -1 && code === options.defaultLocale && options.strategy === "prefix_and_default"
        ? (table.aliases![base] ??= {})
        : (table.routes[base] ??= {})
    own[code] = record.path
  }
  return table
}

export interface LocalizedRoutes {
  routes: RouteRecord[]
  table: RouteTable
}

/** The page records with their per-locale copies, and the route table of `#hamur/i18n/routes`; `routes` is not changed. */
export function localizeRoutes(routes: RouteRecord[], options: ResolvedI18nOptions, rootDir = ""): LocalizedRoutes {
  if (options.strategy === "no_prefix") return { routes, table: tableOf(routes, options, []) }
  const shown = (file: string) => (rootDir ? slashPath(relative(rootDir, file)) : file)
  const originals = flatten(routes)
  for (const { record } of originals) {
    if (record.name.includes(SEPARATOR))
      throw new DiagnosticError(HAMUR_E5816, { record: record.name, shown: shown(record.file) })
  }
  const byName = new Map(originals.map(({ record }) => [record.name, record]))
  const codes = new Set<string>(options.locales.map((locale) => locale.code))
  for (const [name, paths] of Object.entries(options.pages)) {
    const record = byName.get(name)
    if (!record) throw new DiagnosticError(HAMUR_E5817, { name })
    const own = parsePagePath(record.path)
    for (const [code, path] of Object.entries(paths ?? {})) {
      if (!codes.has(code)) throw new DiagnosticError(HAMUR_E5818, { name, code })
      if (path === false) continue
      let segments: Segment[]
      try {
        if (typeof path !== "string") throw new Error("not a string")
        segments = parsePagePath(path)
      } catch {
        throw new DiagnosticError(HAMUR_E5819, { name, code, path: JSON.stringify(path) })
      }
      if (signature(segments) !== signature(own)) {
        const names = paramsOf(own).map((param) => param.name)
        throw new DiagnosticError(HAMUR_E5820, {
          name,
          code,
          path: JSON.stringify(path),
          record: record.path,
          names: names.length ? names.join(", ") : "none",
        })
      }
    }
  }

  const localized = (record: RouteRecord, code: string) => {
    const own = options.pages[record.name]?.[code]
    return typeof own === "string" ? own : record.path
  }
  const domains = options.domains
  const absent = (record: RouteRecord, code: string) => options.pages[record.name]?.[code] === false
  const prefixed = (code: string, path: string) => (domains ? path : `/${code}${path === "/" ? "" : path}`)
  const localeParam = (record: RouteRecord, code: string) =>
    domains ? {} : { readParams: { ...record.readParams, locale: code } }
  const copy = (record: RouteRecord, code: string): RouteRecord => ({
    ...record,
    name: `${record.name}${SEPARATOR}${code}`,
    path: prefixed(code, localized(record, code)),
    ...localeParam(record, code),
    children: record.children.filter((child) => !absent(child, code)).map((child) => copy(child, code)),
  })
  const moved = (record: RouteRecord): RouteRecord => {
    const children = record.children.map(moved)
    const path = localized(record, options.defaultLocale)
    return domains && path === record.path && children.every((child, index) => child === record.children[index])
      ? record
      : { ...record, path, ...localeParam(record, options.defaultLocale), children }
  }

  const keep =
    domains !== undefined || options.strategy === "prefix_except_default" || options.strategy === "prefix_and_default"
  const copies = options.locales
    .map((locale) => locale.code)
    .filter((code) => (options.strategy !== "prefix_except_default" && !domains) || code !== options.defaultLocale)
  const kept = keep ? routes.map(moved) : []
  const differs = (record: RouteRecord, code: string): boolean =>
    localized(record, code) !== localized(record, options.defaultLocale) ||
    record.children.some((child) => differs(child, code))
  const made = new Map<RouteRecord, Set<string>>()
  const wanted = (record: RouteRecord, code: string): boolean => {
    if (absent(record, code)) return false
    if (!domains) return true
    if (!differs(record, code)) return false
    const paths = flatten([copy(record, code)])
      .map((entry) => entry.record.path)
      .join("\n")
    let seen = made.get(record)
    if (!seen) made.set(record, (seen = new Set()))
    if (seen.has(paths)) return false
    seen.add(paths)
    return true
  }
  const copied = copies.flatMap((code) =>
    routes.filter((record) => wanted(record, code)).map((record) => copy(record, code)),
  )
  const result = [...kept, ...copied]

  const table = tableOf(result, options, domains ? [] : copies)
  if (domains) {
    table.domains = domains
    for (const { record } of originals) {
      const own = (table.routes[record.name] ??= {})
      for (const { code } of options.locales) own[code] ??= localized(record, code)
    }
  }

  if (!domains) {
    for (const { record } of originals) {
      for (const code of copies) {
        if (!absent(record, code)) continue
        ;(table.routes[record.name] ??= {})[code] = prefixed(code, record.path)
        ;(table.missing ??= {})[record.name] = [...(table.missing[record.name] ?? []), code]
      }
    }
  }

  const all = flatten(result)
  const seen = new Map<string, { record: RouteRecord; ancestors: string[] }>()
  for (const entry of [
    ...all.filter((item) => !item.record.name.includes(SEPARATOR)),
    ...all.filter((item) => item.record.name.includes(SEPARATOR)),
  ]) {
    for (const shape of expandOptional(entry.record.path).map(shapeOf)) {
      const other = seen.get(shape)
      const related =
        other && (other.ancestors.includes(entry.record.name) || entry.ancestors.includes(other.record.name))
      if (other && !related && entry.record.name.includes(SEPARATOR)) {
        throw new DiagnosticError(HAMUR_E5821, {
          path: entry.record.path,
          name: entry.record.name,
          otherPath: other.record.path,
          otherName: other.record.name,
          shown: shown(other.record.file),
        })
      }
      if (!other) seen.set(shape, entry)
    }
  }
  return { routes: result, table }
}

const tables = new WeakMap<HamurContext, RouteTable>()

/** The route table `setupRoutes` built for `hamur`; empty before `extendPages` ran. */
export const routeTableOf = (hamur: HamurContext): RouteTable => tables.get(hamur) ?? { copies: [], routes: {} }

export const rememberRouteTable = (hamur: HamurContext, table: RouteTable): void => void tables.set(hamur, table)

/** Route copies, the route table and options templates, the app plugin, the route middleware and the root redirect. */
export function setupRoutes(options: ResolvedI18nOptions, hamur: HamurContext): void {
  const r = createResolver(import.meta.url)
  let table: RouteTable = { copies: [], routes: {} }
  let made = new Set<string>()
  extendPages((routes) => {
    const originals = [...routes]
    const localized = localizeRoutes(routes, options, hamur.options.rootDir)
    routes.splice(0, routes.length, ...localized.routes)
    table = localized.table
    rememberRouteTable(hamur, table)
    const own = Object.fromEntries(Object.entries(hamur.routeRules).filter(([key]) => !made.has(key)))
    const access = localeAccessRules(own, originals, table, options.defaultLocale, hamur.options.app.caseSensitive)
    made = new Set(Object.keys(access))
    if (made.size) addRouteRules(access)
  })
  const exports = (values: Record<string, unknown>) =>
    Object.entries(values)
      .map(([name, value]) => `export const ${name} = ${JSON.stringify(value) ?? "undefined"};\n`)
      .join("")
  addTemplate({
    filename: "i18n/routes",
    getContents: () =>
      exports({
        copies: table.copies,
        routes: table.routes,
        aliases: table.aliases ?? {},
        missing: table.missing ?? {},
        domains: table.domains,
        server: [...new Set(hamur.serverRoutes.map((route) => route.path))],
      }),
  })
  const pluginFile = addAppPlugin({
    src: r.resolve("../runtime/plugin.ts"),
    mode: "all",
    payload: ["i18n", "i18nCatalog"],
    islands: { files: [r.resolve("../adapters/bind.ts")], links: options.localizeLinks },
  })
  addTemplate({
    filename: "i18n/options",
    getContents: () =>
      exports({
        locales: options.locales,
        defaultLocale: options.defaultLocale,
        strategy: options.strategy,
        redirectToDefaultLocale: options.redirectToDefaultLocale,
        cookie: options.detect.cookie,
        timeZone: options.timeZone,
        fallback: options.fallback,
        missingPage: options.missingPage,
        localizeLinks: options.localizeLinks,
        syntax: options.syntax,
        baseURL: hamur.options.app.baseURL.endsWith("/") ? hamur.options.app.baseURL : `${hamur.options.app.baseURL}/`,
        pluginFile,
      }),
  })
  addRouteMiddleware({ path: r.resolve("../runtime/middleware.ts"), global: true })
  if (options.strategy !== "no_prefix" && !options.domains) {
    const given = hamur.notFoundReadParams ?? {}
    const localeAt = (path: string, locale: string) => [path, { ...given[path], locale }]
    hamur.notFoundReadParams = {
      ...given,
      ...Object.fromEntries([
        localeAt("/", options.defaultLocale),
        ...options.locales.map(({ code }) => localeAt(`/${code}`, code)),
      ]),
    }
  }
  if (options.detect.redirect !== "root" || options.strategy === "no_prefix") return
  const { preset, routeRules, prerender } = hamur.options
  const root = routeRules["/"]
  const prerendered =
    runtimeName(preset) === "static" ||
    (!Array.isArray(root) && root?.prerender === true) ||
    typeof prerender.routes === "function" ||
    (prerender.routes ?? []).includes("/")
  if ((options.strategy === "prefix_except_default" || options.strategy === "prefix_and_default") && prerendered)
    useLogger("hamur").warn(diagnostic(HAMUR_W5832, {}))
}
