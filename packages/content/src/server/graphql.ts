import type { HamurEvent } from "hamur/server"
import type { CollectionQuery, QueryClause } from "../runtime/query.ts"
import type { ContentStore } from "../runtime/store.ts"
import { answerExposed, condition, REST_LIMIT } from "./rest.ts"

/** The arguments of `Query.<collection>` in `content.graphql`. */
export interface ListArgs {
  where?: Array<{ field: string; operator?: string | null; value?: string | null }> | null
  order?: Array<{ field: string; direction?: "ASC" | "DESC" | null }> | null
  limit?: number | null
  skip?: number | null
}

const NO_VALUE = new Set(["IS NULL", "IS NOT NULL"])

/** The arguments as the engine's query: a `value` is read as a REST query value is, and `limit` is capped as REST caps it. */
export function graphqlQuery({ where, order, limit, skip }: ListArgs): CollectionQuery {
  const query: CollectionQuery = { limit: limit == null ? REST_LIMIT : Math.min(limit, REST_LIMIT) }
  if (skip != null) query.skip = skip
  if (order?.length)
    query.order = order.map(({ field, direction }): [string, "ASC" | "DESC"] => [field, direction ?? "ASC"])
  if (where?.length) {
    query.where = where.map(({ field, operator, value }): QueryClause => {
      const written = operator ?? "="
      if (value == null)
        return {
          join: "AND",
          field,
          operator: written.toUpperCase() as never,
          ...(NO_VALUE.has(written.toUpperCase()) ? {} : { value: null }),
        }
      return { join: "AND", ...condition(field, written, value) }
    })
  }
  return query
}

/** `Query.<collection>`: the entries the arguments select. */
export const contentList = (store: ContentStore, name: string, args: ListArgs, event?: HamurEvent): Promise<unknown> =>
  answerExposed(store, name, () => graphqlQuery(args), event)

/** `Query.<collection>Item`: the entry whose `key` (`path` for a page, `id` for data) is `value`, or null. */
export async function contentItem(
  store: ContentStore,
  name: string,
  key: "path" | "id",
  value: string,
  event?: HamurEvent,
): Promise<unknown> {
  const found = (await answerExposed(
    store,
    name,
    () => ({
      where: [{ join: "AND", field: key, operator: "=", value }],
      limit: 1,
    }),
    event,
  )) as unknown[]
  return found[0] ?? null
}

/** A field with no GraphQL type of its own: its value as JSON text, null when it is missing. */
export const jsonField =
  (field: string) =>
  (parent: Record<string, unknown>): string | null =>
    parent[field] === undefined || parent[field] === null ? null : JSON.stringify(parent[field])
