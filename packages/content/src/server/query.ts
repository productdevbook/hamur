/// <reference path="../env.d.ts" />
import store from "#hamur/content/store"
import type { HamurEvent } from "hamur/server"
import { navigationOf, surroundingsOf, type NavigationItem, type SurroundingsOptions } from "../runtime/navigation.ts"
import { createQuery, queryStore, type CollectionQueryBuilder } from "../runtime/query.ts"
import { searchSectionsOf, type SearchSection, type SearchSectionsOptions } from "../runtime/sections.ts"
import type {
  CollectionField,
  CollectionItem,
  CollectionName,
  HamurContentCollections,
  HamurRunTimeCollections,
} from "../index.ts"
import type { ContentEntry } from "../types.ts"

type Collections = keyof HamurContentCollections | keyof HamurRunTimeCollections

/** The names of `content.config.ts` and of the collections made at run time, `string` while typegen has written none of either. */
type QueriedName = [Collections] extends [never] ? string : Collections & string

/** A query from a handler, over every collection, `expose: false` ones and those made at run time on the site of `event` included. */
export function queryCollection<N extends QueriedName>(
  event: HamurEvent,
  name: N,
): CollectionQueryBuilder<CollectionItem<N>, never, CollectionField<N>>
export function queryCollection<T = ContentEntry>(event: HamurEvent, name: QueriedName): CollectionQueryBuilder<T>
export function queryCollection(event: HamurEvent, name: string): CollectionQueryBuilder<any, never, any> {
  return createQuery((query) => queryStore(store, name, query, event))
}

/** The navigation tree from a handler, over any collection. */
export function queryCollectionNavigation(
  event: HamurEvent,
  name: CollectionName,
  extraFields?: string[],
): Promise<NavigationItem[]> {
  return navigationOf(() => queryCollection<ContentEntry>(event, name), extraFields)
}

/** The entries around `path` from a handler. */
export function queryCollectionItemSurroundings<N extends CollectionName, F extends string = never>(
  event: HamurEvent,
  name: N,
  path: string,
  options?: SurroundingsOptions<F>,
) {
  return surroundingsOf<CollectionItem<N>, F>(() => queryCollection<CollectionItem<N>>(event, name), path, options)
}

/** The sections of a collection's pages from a handler, over any collection. */
export function queryCollectionSearchSections(
  event: HamurEvent,
  name: CollectionName,
  options?: SearchSectionsOptions,
): Promise<SearchSection[]> {
  return searchSectionsOf(() => queryCollection<Record<string, unknown>>(event, name), options)
}
