/// <reference path="../env.d.ts" />
import store from "#hamur/content/store"
import type { HamurEvent } from "hamur/server"
import { navigationOf, surroundingsOf, type NavigationItem, type SurroundingsOptions } from "../runtime/navigation.ts"
import { createQuery, queryStore, type CollectionQueryBuilder } from "../runtime/query.ts"
import { searchSectionsOf, type SearchSection, type SearchSectionsOptions } from "../runtime/sections.ts"
import { eventFor } from "./read.ts"
import type {
  CollectionField,
  CollectionItem,
  CollectionName,
  HamurContentCollections,
  HamurRunTimeCollections,
} from "../index.ts"
import type { ContentEntry } from "../types.ts"

const queryOf = <T, K extends string = string>(event: HamurEvent | undefined, name: string, asApp = false) =>
  createQuery<T, K>((query) => queryStore(store, name, query, eventFor(event, name), { asApp }))

type Collections = keyof HamurContentCollections | keyof HamurRunTimeCollections

/** The names of `content.config.ts` and of the collections made at run time, `string` while typegen has written none of either. */
type QueriedName = [Collections] extends [never] ? string : Collections & string

export interface QueryCollectionOptions {
  /** Reads every published entry whoever asks; the caller decides what its answer shows. */
  asApp?: boolean
}

/**
 * A query from a handler, over every collection, `expose: false` ones and those made at run time on the site of `event` included. A reader
 * whom `read` of the collection keeps out gets no entries.
 */
export function queryCollection<N extends QueriedName>(
  event: HamurEvent | undefined,
  name: N,
  options?: QueryCollectionOptions,
): CollectionQueryBuilder<CollectionItem<N>, never, CollectionField<N>>
export function queryCollection<T = ContentEntry>(
  event: HamurEvent | undefined,
  name: QueriedName,
  options?: QueryCollectionOptions,
): CollectionQueryBuilder<T>
export function queryCollection(
  event: HamurEvent | undefined,
  name: string,
  { asApp }: QueryCollectionOptions = {},
): CollectionQueryBuilder<any, never, any> {
  return queryOf(event, name, asApp)
}

/** The navigation tree from a handler, over any collection. */
export function queryCollectionNavigation(
  event: HamurEvent,
  name: CollectionName,
  extraFields?: string[],
): Promise<NavigationItem[]> {
  return navigationOf(() => queryOf<ContentEntry>(event, name), extraFields)
}

/** The entries around `path` from a handler. */
export function queryCollectionItemSurroundings<N extends CollectionName, F extends string = never>(
  event: HamurEvent,
  name: N,
  path: string,
  options?: SurroundingsOptions<F>,
) {
  return surroundingsOf<CollectionItem<N>, F>(() => queryOf<CollectionItem<N>>(event, name), path, options)
}

/** The sections of a collection's pages from a handler, over any collection. */
export function queryCollectionSearchSections(
  event: HamurEvent,
  name: CollectionName,
  options?: SearchSectionsOptions,
): Promise<SearchSection[]> {
  return searchSectionsOf(() => queryOf<Record<string, unknown>>(event, name), options)
}
