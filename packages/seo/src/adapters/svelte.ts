import { useApp, useHead, useRoute } from "@hamur/adapter-svelte"
import { onDestroy } from "svelte"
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
  // useHead reads the getter again in an $effect and owns the apply.
  useHead(() => {
    store.set(key, nodeList(typeof nodes === "function" ? nodes() : nodes))
    return {}
  })
  if (typeof document !== "undefined") onDestroy(() => store.remove(key))
}

export function useBreadcrumbItems(options: BreadcrumbOptions = {}): BreadcrumbItem[] {
  const app = appOfCall(useApp)
  const route = useRoute()
  const read = () =>
    breadcrumbItems(
      { path: route.path, resolve: (to) => routeOf(app, to), titles: schemaStoreOf(app).titles, i18n: i18nOf(app) },
      options,
    )
  useSchemaOrg(() => breadcrumbNodes(app, read(), options))
  return read()
}
