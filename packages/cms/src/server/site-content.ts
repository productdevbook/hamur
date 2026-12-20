/// <reference path="../env.d.ts" />
import { takesTokens } from "#hamur/cms/admin"
import { store } from "#hamur/cms/files"
import { baseURL } from "#hamur/cms/tenancy"
import type { HamurEvent } from "hamur/server"
import { deps as adminDeps, depsOf } from "./admin/handlers.ts"
import { requestUser } from "./admin/session-user.ts"
import type { AdminDeps } from "./admin/types.ts"
import { asToken } from "./as-token.ts"
import { createCommentsApi } from "./comments-api.ts"
import { createContentApi } from "./content-api.ts"
import { readAsVisitor } from "./entries.ts"
import { createEntryWriter } from "./entry-writer.ts"
import { createFormsApi } from "./forms-api.ts"
import { boundValues } from "./install.ts"
import { entriesApi, siteCollections } from "./site-api.ts"
import { commentedEntry } from "./site-comments.ts"

const deps: AdminDeps = { ...adminDeps, user: requestUser }

const answerOf = (deps: AdminDeps) =>
  createContentApi({
    deps,
    visitor: entriesApi,
    asToken: takesTokens ? asToken : undefined,
    baseURL,
    collections: siteCollections,
    orderOf: (collection) =>
      Object.hasOwn(store.collections, collection) ? store.collections[collection]!.order : undefined,
    maxValues: () => boundValues,
  })

/** The answer of `/api/_cms/**`. */
export const contentApi = (event: HamurEvent): Promise<Response> => answerOf(depsOf(event, deps))(event)

/** The answer of `/api/_cms/forms/<form>`, which no session and no token changes. */
export const formsApi = (event: HamurEvent): Promise<Response> =>
  createFormsApi({ deps: depsOf(event, deps), baseURL, entries: contentApi })(event)

/** The answer of `/api/_cms/comments/<collection>`, which takes a comment on what every visitor reads alone. */
export const commentsApi = (event: HamurEvent): Promise<Response> =>
  createCommentsApi({
    deps: depsOf(event, deps),
    baseURL,
    entries: contentApi,
    entry: (event, entry) => {
      readAsVisitor(event)
      return commentedEntry(event, entry)
    },
  })(event)

export const entryWriter = (event: HamurEvent, collection: string) =>
  createEntryWriter(event, collection, depsOf(event, deps))
