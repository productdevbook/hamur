/// <reference path="../../env.d.ts" />
import { blocks, schemas as blockSchemas } from "#hamur/cms/blocks"
import {
  admin,
  connection,
  loadMail,
  loadUsers,
  login,
  markdown,
  maxRows,
  schemas,
  takesTokens,
} from "#hamur/cms/admin"
import { admin as adminURL, limits, tenancy } from "#hamur/cms/tenancy"
import { locales } from "#hamur/cms/locales"
import { useDatabase } from "@hamur/db/server"
import { definePlugin, useSiteConfig, type HamurEvent } from "hamur/server"
import { derivedCode } from "hamur/server/internal"
import { appFiles } from "../app-files.ts"
import { asToken } from "../as-token.ts"
import { handoffURL } from "../handoff.ts"
import { mediaFiles, mediaLibrary } from "../media-app.ts"
import { appCollections } from "../site-api.ts"
import { siteExports } from "../site-exports.ts"
import { rebuild, tellReview, webhooks } from "../site-outgoing.ts"
import { database, siteDatabases } from "../site-databases.ts"
import { searchIndexes } from "../site-search.ts"
import { appAnswersAt, outputAt, outputs } from "../site-outputs.ts"
import { usesToken } from "../request.ts"
import { refuseSuspended } from "../site-writes.ts"
import { answerAdminApi, answerRefusal, tokenScope } from "./api.ts"
import { withAdminPolicy } from "./policy.ts"
import { requestUser, sessionUser } from "./session-user.ts"
import { answerAdminPage } from "./shell.ts"
import { inviteSite, siteById } from "./site.ts"
import type { AdminDeps } from "./types.ts"

export const deps: AdminDeps = {
  admin,
  schemas,
  blocks: { list: blocks, schemas: blockSchemas },
  appCollections,
  db: () => useDatabase(connection),
  databases: siteDatabases,
  user: sessionUser,
  tenant: (event) => useSiteConfig(event).tenant,
  site: inviteSite,
  ...(loadMail ? { mail: async (message, options) => (await loadMail!()).sendMail(message, options) } : {}),
  ...(loadUsers ? { users: async (ids) => (await loadUsers!()).default(ids) } : {}),
  ...(markdown
    ? {
        markdown: async (source, stored) =>
          (await markdown!.load()).readMarkdown(source, { syntax: markdown!.syntax, blocks, stored }),
      }
    : {}),
  login,
  searchIndex: searchIndexes.problems,
  mixed: { ...appFiles, maxRows },
  outputAt,
  answered: appAnswersAt,
  feedsSaved: outputs.forgetFeeds,
  rebuild,
  webhooks: webhooks !== undefined,
  ...(tellReview ? { tellReview } : {}),
  media: mediaLibrary,
  limits,
  exports: siteExports,
  locales,
  ...(import.meta.dev ? {} : { setupCode: () => derivedCode("hamur-cms-setup") }),
  ...(tenancy ? { tenancy } : {}),
  siteOf: siteById,
  handoff: (event, tenant) => handoffURL(event, tenant, adminURL),
}

/** `given` over the database of the request's site. */
export const depsOf = (event: HamurEvent, given: AdminDeps = deps): AdminDeps => ({
  ...given,
  db: () => database(given.tenant(event)),
})

export const adminPage = (event: HamurEvent): Promise<Response> => answerAdminPage(event, depsOf(event))

/** The admin's API takes a session, and an access token for what `hamur cms export` and `hamur cms import` ask of it. */
export const adminApi = (event: HamurEvent): Promise<Response> =>
  takesTokens && usesToken(event) && tokenScope(event, deps) !== undefined
    ? asToken(event, () => answerAdminApi(event, { ...depsOf(event), user: requestUser })).catch(answerRefusal)
    : answerAdminApi(event, depsOf(event))

/** The files of the media library, for every visitor. */
export const mediaFile = mediaFiles.answer

/** The bytes of an upload. */
export async function mediaUpload(event: HamurEvent): Promise<Response> {
  const refuse = () => refuseSuspended(event, depsOf(event))
  await refuse()
  return mediaFiles.receive(event, refuse)
}

/** Runs after the route rules wrote their headers, so the admin's policy joins the app's instead of replacing it. */
export const adminFrames = definePlugin((server) => {
  server.hooks.hook("beforeResponse", (event, response) => withAdminPolicy(admin, event, response))
})
