/// <reference path="../env.d.ts" />
import { locales } from "#hamur/cms/locales"
import { connection } from "#hamur/cms/publish"
import { baseURL, login } from "#hamur/cms/tenancy"
import { QueryError } from "@hamur/content/db"
import { queryCollection } from "@hamur/content/server"
import { useDatabase } from "@hamur/db/server"
import { createCommentReader } from "./comment-reader.ts"
import type { CommentsApiOptions } from "./comments-api.ts"
import { pagesFor } from "./locales.ts"
import { createTenantReader } from "./tenants.ts"

/** Read as every query of the collection is, so what hides the entry from a request hides its comments. */
export const commentedEntry: CommentsApiOptions["entry"] = async (event, { collection, id }) => {
  try {
    const entry = await queryCollection<{ id: string; path?: string; locale?: string; comments?: unknown }>(
      event,
      collection as never,
    )
      .where("id", "=", id)
      .first()
    if (!entry) return undefined
    const { path, locale } = entry
    const page = path === undefined ? undefined : await pagesFor(event, locales, baseURL).at(path, locale)
    return { closed: entry.comments === false, paths: [path, page?.path].filter((one) => one !== undefined) }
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
