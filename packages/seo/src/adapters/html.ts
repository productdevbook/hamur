import { useApp, useId, useRoute } from "@hamur/adapter-html"
import type { AppContext } from "hamur/app"
import { appOfCall, nodeList, schemaStoreOf } from "../runtime/schema-store.ts"
import {
  breadcrumbItems,
  breadcrumbNodes,
  i18nOf,
  routeOf,
  type BreadcrumbItem,
  type BreadcrumbOptions,
} from "../runtime/breadcrumbs.ts"
import type { SchemaNode } from "../schema.ts"

export type { BreadcrumbItem, BreadcrumbOptions, SchemaNode }

const hooked = new WeakSet<AppContext>()
const last = new WeakMap<AppContext, number>()

/** The calls of a page render are numbered in order; a number that does not grow starts a new render, so the calls of the one before are dropped. */
export function useSchemaOrg(nodes: SchemaNode | SchemaNode[]): void {
  const app = appOfCall(useApp)
  const store = schemaStoreOf(app)
  if (!hooked.has(app)) {
    hooked.add(app)
    app.hooks.hook("page:start", () => store.clear())
  }
  const id = useId()
  const index = Number(id.slice(2))
  if (index <= (last.get(app) ?? -1)) store.clear()
  last.set(app, index)
  store.set(id, nodeList(nodes))
}

export function useBreadcrumbItems(options: BreadcrumbOptions = {}): BreadcrumbItem[] {
  const app = appOfCall(useApp)
  const path = useRoute().path
  const items = breadcrumbItems(
    { path, resolve: (to) => routeOf(app, to), titles: schemaStoreOf(app).titles, i18n: i18nOf(app) },
    options,
  )
  useSchemaOrg(breadcrumbNodes(app, items, options))
  return items
}
