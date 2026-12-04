/// <reference path="./env.d.ts" />
import client from "#hamur/content/client"
import { noteDependency } from "hamur/app"
import { createClientQuery } from "./runtime/client.ts"
import {
  findPageBreadcrumb,
  findPageChildren,
  findPageHeadline,
  findPageSiblings,
  navigationOf,
  surroundingsOf,
  type NavigationItem,
  type SurroundingsOptions,
} from "./runtime/navigation.ts"
import { createQuery, QueryError, queryStore, type CollectionQueryBuilder } from "./runtime/query.ts"
import {
  searchSectionsOf,
  type HeadingTag,
  type SearchSection,
  type SearchSectionsOptions,
} from "./runtime/sections.ts"
import { serverStore } from "./runtime/server-store.ts"
import type { CollectionField, CollectionItem, CollectionName } from "./index.ts"
import type { ContentEntry } from "./types.ts"

export { findPageBreadcrumb, findPageChildren, findPageHeadline, findPageSiblings }
export type { HeadingTag, NavigationItem, SearchSection, SearchSectionsOptions, SurroundingsOptions }
export type {
  CollectionQuery,
  CollectionQueryBuilder,
  FieldHead,
  FieldPath,
  QueryClause,
  QueryCondition,
  QueryDirection,
  QueryGroup,
  QueryGroupBuilder,
  QueryOperator,
  QueryResult,
} from "./runtime/query.ts"

const inBrowser = createClientQuery(client)

/** On the server the store in process, in the browser `content.clientQuery`'s way. */
export function queryCollection<N extends CollectionName>(
  name: N,
): CollectionQueryBuilder<CollectionItem<N>, never, CollectionField<N>>
export function queryCollection<T = ContentEntry>(name: CollectionName): CollectionQueryBuilder<T>
export function queryCollection(name: string): CollectionQueryBuilder<any, never, any> {
  noteDependency(`content:${name}`)
  if (!import.meta.server) return inBrowser(name)
  return createQuery((query) => {
    const store = serverStore()
    if (!store) throw new QueryError("the content store is not loaded; add @hamur/content to modules")
    return queryStore(store, name, query)
  })
}

/** The tree of a page collection by directory. */
export function queryCollectionNavigation(name: CollectionName, extraFields?: string[]): Promise<NavigationItem[]> {
  noteDependency(`content:${name}`)
  return navigationOf(() => queryCollection<ContentEntry>(name), extraFields)
}

/** The entries before and after `path` in the collection's order, `null` where there is none. */
export function queryCollectionItemSurroundings<N extends CollectionName, F extends string = never>(
  name: N,
  path: string,
  options?: SurroundingsOptions<F>,
) {
  noteDependency(`content:${name}`)
  return surroundingsOf<CollectionItem<N>, F>(() => queryCollection<CollectionItem<N>>(name), path, options)
}

/** Every page of the collection split at its headings, from the server or the browser. */
export function queryCollectionSearchSections(
  name: CollectionName,
  options?: SearchSectionsOptions,
): Promise<SearchSection[]> {
  noteDependency(`content:${name}`)
  return searchSectionsOf(() => queryCollection<Record<string, unknown>>(name), options)
}
