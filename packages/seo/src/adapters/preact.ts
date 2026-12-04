import { useApp, useRoute } from "@hamur/adapter-preact"
import { useLayoutEffect, useRef } from "preact/hooks"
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

const isServer = typeof window === "undefined"

export function useSchemaOrg(nodes: SchemaNode | SchemaNode[]): void {
  const store = schemaStoreOf(appOfCall(useApp))
  const key = useRef({}).current
  if (isServer) store.set(key, nodeList(nodes))
  useLayoutEffect(() => {
    store.set(key, nodeList(nodes))
  })
  useLayoutEffect(() => () => store.remove(key), [store, key])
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
