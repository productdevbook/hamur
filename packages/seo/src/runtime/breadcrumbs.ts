import { matchRoute, type AppContext } from "hamur/app"
import { defineBreadcrumbList } from "../schema/helpers.ts"
import type { SchemaNode } from "../schema.ts"
import { schemaStoreOf } from "./schema-store.ts"

export interface BreadcrumbItem {
  label: string
  to: string | undefined
  current: boolean
}

export interface BreadcrumbOptions {
  hideRoot?: boolean
  overrides?: (Partial<BreadcrumbItem> | false | undefined)[]
  schemaOrg?: boolean
}

interface I18nLike {
  localeOf(path: string): { code: string }
  localePath(to: string, code: string): string
}

export interface BreadcrumbEnv {
  /** The route's app path, below `app.baseURL`, with the locale prefix when it has one. */
  path: string
  resolve(path: string): { name?: string }
  titles: Record<string, string>
  i18n?: I18nLike
}

const SEPARATOR = "___"

const fromSegment = (segment: string): string => {
  let text = segment
  try {
    text = decodeURIComponent(segment)
  } catch {}
  text = text.replaceAll("-", " ")
  return text.charAt(0).toUpperCase() + text.slice(1)
}

/** One item per path prefix of `env.path`, root first. */
export function breadcrumbItems(env: BreadcrumbEnv, options: BreadcrumbOptions = {}): BreadcrumbItem[] {
  const code = env.i18n?.localeOf(env.path).code
  const segments = env.path.split("/").filter(Boolean)
  if (segments[0] === code) segments.shift()
  const items: BreadcrumbItem[] = []
  for (let count = 0; count <= segments.length; count++) {
    const prefix = `/${segments.slice(0, count).join("/")}`
    const path = env.i18n && code ? env.i18n.localePath(prefix, code) : prefix
    const name = env.resolve(path).name
    const title = name === undefined ? undefined : (env.titles[name] ?? env.titles[name.split(SEPARATOR)[0]!])
    const label = title ?? (count === 0 ? "Home" : fromSegment(segments[count - 1]!))
    items.push({ label, to: name === undefined ? undefined : path, current: count === segments.length })
  }
  const shown = options.hideRoot ? items.slice(1) : items
  return shown.flatMap((item, index) => {
    const override = options.overrides?.[index]
    if (override === false) return []
    return [override ? { ...item, ...override } : item]
  })
}

/** The `BreadcrumbList` of `items`, or no node when `schemaOrg` is off. */
export function breadcrumbNodes(app: AppContext, items: BreadcrumbItem[], options: BreadcrumbOptions): SchemaNode[] {
  if (options.schemaOrg === false) return []
  const store = schemaStoreOf(app)
  return [
    defineBreadcrumbList({
      itemListElement: items.map(({ label, to }) => {
        const item = to === undefined ? undefined : store.urlOf(to)
        return { name: label, ...(item === undefined ? {} : { item }) }
      }),
    }),
  ]
}

export const i18nOf = (app: AppContext): I18nLike | undefined => (app as { i18n?: I18nLike }).i18n

/** The page route an app path reaches, from `#hamur/route-paths`, so a page whose record the client has not read still matches. */
export function routeOf(app: AppContext, path: string): { name?: string } {
  const name = matchRoute(`${schemaStoreOf(app).base}${path}`)?.name
  return name === undefined ? {} : { name }
}
