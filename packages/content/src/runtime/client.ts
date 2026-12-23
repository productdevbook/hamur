import { $fetch, FetchError } from "hamur/app"
import type { ContentEntry } from "../types.ts"
import {
  createQuery,
  QUERY_PATH,
  QueryError,
  runQuery,
  type CollectionQuery,
  type CollectionQueryBuilder,
  type QueriedCollection,
} from "./query.ts"

/** One collection as `#hamur/content/client` lists it; `load` only for an exposed collection under `"local"`. */
export interface ClientCollection extends QueriedCollection {
  expose: boolean
  /** A page of the collection is under a `basicAuth` rule that the query endpoint does not share. */
  basicAuth?: true
  /** `read` of the collection is not `"everyone"`: the browser always asks the server for it. */
  closed?: true
  load?: () => Promise<{ default: ContentEntry[] }>
}

export interface ClientQueryConfig {
  mode: "api" | "local"
  /** `app.baseURL`, present when `content.raw` is on. */
  raw?: string
  /** `auth.redirect.login`, present when a collection is closed and `@hamur/auth` is in `use`. */
  login?: string
  collections: Record<string, ClientCollection>
}

/** `POST <baseURL>_hamur/content/query`; a 400 is the engine's refusal. */
export async function postQuery(body: { collection: string; query: CollectionQuery; signIn?: true }): Promise<unknown> {
  try {
    return await $fetch<unknown>(QUERY_PATH, { method: "POST", body, retry: 0 })
  } catch (error) {
    const message =
      error instanceof FetchError && error.status === 400
        ? (error.data as { message?: unknown } | undefined)?.message
        : undefined
    throw typeof message === "string" ? new QueryError(message) : error
  }
}

const caches = new Set<Map<string, Promise<ContentEntry[]>>>()

/** `hamur dev`: drops the fetched chunk of `name`, so the next local query fetches it again. */
export function forgetChunk(name: string): void {
  for (const cache of caches) cache.delete(name)
}

/** `queryCollection` in the browser, over the endpoint or the collection's chunk fetched once; with `signIn` the endpoint answers 401 to a reader of a closed collection who is signed out. */
export function createClientQuery(
  config: ClientQueryConfig,
  post: typeof postQuery = postQuery,
  signIn = false,
): <T = ContentEntry>(name: string) => CollectionQueryBuilder<T> {
  const loaded = new Map<string, Promise<ContentEntry[]>>()
  caches.add(loaded)
  const entries = (name: string, load: NonNullable<ClientCollection["load"]>): Promise<ContentEntry[]> => {
    let promise = loaded.get(name)
    if (!promise) {
      promise = load().then((chunk) => chunk.default)
      loaded.set(name, promise)
      promise.catch(() => loaded.get(name) === promise && loaded.delete(name))
    }
    return promise
  }
  return <T = ContentEntry>(name: string): CollectionQueryBuilder<T> => {
    const collection = Object.hasOwn(config.collections, name) ? config.collections[name] : undefined
    if (!collection) throw new QueryError(`queryCollection: unknown collection ${JSON.stringify(name)}`)
    if (!collection.expose)
      throw new QueryError(
        `queryCollection(${JSON.stringify(name)}): the collection is not exposed to the client (expose: false)`,
      )
    if (collection.basicAuth)
      throw new QueryError(
        `queryCollection(${JSON.stringify(name)}): pages of the collection are under basicAuth, whose credentials a browser does not send to ${QUERY_PATH}; query it in a handler that a read of the page calls, which runs on the server`,
      )
    const { load } = collection
    if (config.mode === "local" && load)
      return createQuery<T>(async (query) => runQuery(name, collection, await entries(name, load), query))
    return createQuery<T>((query) => post({ collection: name, query, ...(signIn ? { signIn } : {}) }))
  }
}
