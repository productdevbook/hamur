/// <reference path="../env.d.ts" />
import { connection } from "#hamur/cms/publish"
import { baseURL, login } from "#hamur/cms/tenancy"
import { QueryError } from "@hamur/content/db"
import { queryCollection } from "@hamur/content/server"
import { useDatabase } from "@hamur/db/server"
import { createCommentReader } from "./comment-reader.ts"
import type { CommentsApiOptions } from "./comments-api.ts"
import { createTenantReader } from "./tenants.ts"

/** Read as every query of the collection is, so what hides the entry from a request hides its comments. */
export const commentedEntry: CommentsApiOptions["entry"] = async (event, { collection, id }) => {
  try {
    const entry = await queryCollection<{ id: string; comments?: unknown }>(event, collection as never)
      .where("id", "=", id)
      .first()
    return entry ? { closed: entry.comments === false } : undefined
  } catch (error) {
    if (error instanceof QueryError) return undefined
    throw error
  }
}

const database = () => useDatabase(connection)

export const readComments = createCommentReader({
  database,
  tenant: createTenantReader({ database }),
  entry: commentedEntry,
  baseURL,
  login,
})
