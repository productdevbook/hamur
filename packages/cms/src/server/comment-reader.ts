import type { Database } from "@hamur/db"
import { cacheTag, createError, useSiteConfig, type HamurEvent } from "hamur/server"
import { allowedPaths, isCacheFork, isPrerender } from "hamur/server/internal"
import type { CmsCommentList } from "../comments.ts"
import type { CmsTenant } from "../types.ts"
import { commentsTag } from "./cache-tags.ts"
import { commentForm, type CommentsApiOptions } from "./comments-api.ts"
import { commentsOf } from "./comment-settings.ts"
import { COMMENTS_PAGE, readComments, type CommentedEntry } from "./comments.ts"

export interface CommentsQuery {
  /** The threads one read gives, 1 to 50; default 20. */
  limit?: number
  /** The `next` of the read before, for the older ones. */
  cursor?: string | null | undefined
}

const THREADS = 20

interface ReaderOptions {
  /** The database of the rows of a site. */
  database(tenant: string): Database
  tenant(event: HamurEvent): Promise<Pick<CmsTenant, "settings"> | undefined>
  entry: CommentsApiOptions["entry"]
  baseURL: string
  login: string
}

/** `useComments` over a connection, the site's row and the entries of the app's collections. */
export function createCommentReader({ database, tenant: readTenant, entry: readEntry, ...page }: ReaderOptions) {
  return async (
    event: HamurEvent,
    entry: CommentedEntry,
    { limit = THREADS, cursor }: CommentsQuery = {},
  ): Promise<CmsCommentList> => {
    if (!Number.isInteger(limit) || limit < 1 || limit > COMMENTS_PAGE)
      throw createError({
        status: 500,
        message: `useComments: limit must be an integer from 1 to ${COMMENTS_PAGE} (got ${String(limit)})`,
      })
    if (import.meta.prerender === true || isPrerender(event.request))
      throw createError({
        status: 500,
        message: `${event.url.pathname} was prerendered and called useComments(); a prerendered file never shows a new comment; remove prerender from its route rule or use swr`,
      })
    const { tenant } = useSiteConfig(event)
    const ref = { collection: entry.collection, id: entry.id }
    if (isCacheFork(event)) await cacheTag(event, commentsTag(tenant, ref.collection, ref.id))
    const settings = commentsOf((await readTenant(event))?.settings ?? {})
    const found = settings.collections.includes(ref.collection) ? await readEntry(event, ref) : undefined
    const paths = found?.paths ?? []
    const allowed = paths.length ? await allowedPaths(event, () => [...paths]) : undefined
    if (!found || (allowed && !paths.every(allowed))) return { count: 0, items: [] }
    const list = await readComments({ db: database(tenant), tenant }, ref, { limit, cursor: cursor || undefined })
    return { ...list, ...(found.closed ? {} : { form: commentForm(page, ref, settings) }) }
  }
}
