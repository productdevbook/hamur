import { useApp, useHead, useRoute } from "@hamur/adapter-vue"
import { computed, getCurrentScope, onScopeDispose, toValue, type ComputedRef, type MaybeRefOrGetter } from "vue"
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

type MaybeRefOrGetterDeep<T> = MaybeRefOrGetter<
  T extends (...args: never[]) => unknown
    ? T
    : T extends readonly (infer U)[]
      ? MaybeRefOrGetterDeep<U>[]
      : T extends object
        ? { [K in keyof T]: MaybeRefOrGetterDeep<T[K]> }
        : T
>

function resolve(value: unknown): unknown {
  const read = toValue(value as MaybeRefOrGetter<unknown>)
  if (Array.isArray(read)) return read.map(resolve)
  if (typeof read !== "object" || read === null || read instanceof Date) return read
  return Object.fromEntries(Object.entries(read).map(([name, item]) => [name, resolve(item)]))
}

export function useSchemaOrg(nodes: MaybeRefOrGetterDeep<SchemaNode | SchemaNode[]>): void {
  const store = schemaStoreOf(appOfCall(useApp))
  const key = {}
  // useHead re-reads the getter whenever a ref in it changes and owns the watch and the apply.
  useHead(() => {
    store.set(key, nodeList(resolve(nodes) as SchemaNode | SchemaNode[]))
    return {}
  })
  if (typeof document !== "undefined" && getCurrentScope()) onScopeDispose(() => store.remove(key))
}

export function useBreadcrumbItems(options: BreadcrumbOptions = {}): ComputedRef<BreadcrumbItem[]> {
  const app = appOfCall(useApp)
  const route = useRoute()
  const items = computed(() =>
    breadcrumbItems(
      { path: route.path, resolve: (to) => routeOf(app, to), titles: schemaStoreOf(app).titles, i18n: i18nOf(app) },
      options,
    ),
  )
  useSchemaOrg((() => breadcrumbNodes(app, items.value, options)) as Parameters<typeof useSchemaOrg>[0])
  return items
}
