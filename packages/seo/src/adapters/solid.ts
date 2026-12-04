import { useApp, useHead, useRoute } from "@hamur/adapter-solid"
import { createMemo, onCleanup, type Accessor } from "solid-js"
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

export function useSchemaOrg(nodes: SchemaNode | SchemaNode[] | (() => SchemaNode | SchemaNode[])): void {
  const store = schemaStoreOf(appOfCall(useApp))
  const key = {}
  // useHead tracks the getter in an effect and owns the apply.
  useHead(() => {
    store.set(key, nodeList(typeof nodes === "function" ? nodes() : nodes))
    return {}
  })
  if (typeof document !== "undefined") onCleanup(() => store.remove(key))
}

export function useBreadcrumbItems(options: BreadcrumbOptions = {}): Accessor<BreadcrumbItem[]> {
  const app = appOfCall(useApp)
  const route = useRoute()
  const items = createMemo(() =>
    breadcrumbItems(
      { path: route().path, resolve: (to) => routeOf(app, to), titles: schemaStoreOf(app).titles, i18n: i18nOf(app) },
      options,
    ),
  )
  useSchemaOrg(() => breadcrumbNodes(app, items(), options))
  return items
}
