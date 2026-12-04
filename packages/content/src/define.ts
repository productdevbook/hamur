import type { CollectionDefinition, ContentConfig, LiveCollectionDefinition, LiveLoader, Transformer } from "./types.ts"
import type { StandardSchemaV1 } from "hamur/server"

export function defineContentConfig<C extends Record<string, CollectionDefinition | LiveCollectionDefinition>>(
  config: ContentConfig<C>,
): ContentConfig<C> {
  return config
}

export function defineTransformer<T extends Transformer>(transformer: T): T {
  return transformer
}

export function defineCollection<T extends CollectionDefinition>(collection: T): T {
  return collection
}

/** A collection fetched at request time by `loader`, read with `getLiveCollection` and `getLiveEntry`. */
export function defineLiveCollection<L extends LiveLoader, S extends StandardSchemaV1>(collection: {
  loader: L
  schema: S
}): LiveCollectionDefinition<L, S>
// Without a schema the type is fixed to `undefined`: inside defineContentConfig the return type's context would infer `StandardSchemaV1`.
export function defineLiveCollection<L extends LiveLoader>(collection: {
  loader: L
  schema?: undefined
}): LiveCollectionDefinition<L, undefined>
export function defineLiveCollection(collection: {
  loader: LiveLoader
  schema?: StandardSchemaV1
}): LiveCollectionDefinition {
  return { ...collection, live: true }
}
