/// <reference path="../../env.d.ts" />
import { blocks, schemas as blockSchemas } from "#hamur/cms/blocks"
import { admin, connection, loadMail, loadUsers, localePath, login, markdown, maxRows, schemas } from "#hamur/cms/admin"
import { admin as adminURL, tenancy } from "#hamur/cms/tenancy"
import { useDatabase } from "@hamur/db/server"
import { definePlugin, useSiteConfig, type HamurEvent } from "hamur/server"
import { appFiles } from "../app-files.ts"
import { handoffURL } from "../handoff.ts"
import { mediaFiles, mediaLibrary } from "../media-app.ts"
import { appCollections } from "../site-api.ts"
import { webhooks } from "../site-outgoing.ts"
import { searchIndexes } from "../site-search.ts"
import { appAnswersAt, outputAt, outputs } from "../site-outputs.ts"
import { answerAdminApi } from "./api.ts"
import { withAdminPolicy } from "./policy.ts"
import { sessionUser } from "./session-user.ts"
import { answerAdminPage } from "./shell.ts"
import { inviteSite, siteById } from "./site.ts"
import type { AdminDeps } from "./types.ts"

export const deps: AdminDeps = {
  admin,
  schemas,
  blocks: { list: blocks, schemas: blockSchemas },
  appCollections,
  db: () => useDatabase(connection),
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
  webhooks: webhooks !== undefined,
  media: mediaLibrary,
  ...(localePath ? { localePath } : {}),
  ...(tenancy ? { tenancy } : {}),
  siteOf: siteById,
  handoff: (event, tenant) => handoffURL(event, tenant, adminURL),
}

export const adminPage = (event: HamurEvent): Promise<Response> => answerAdminPage(event, deps)

export const adminApi = (event: HamurEvent): Promise<Response> => answerAdminApi(event, deps)

/** The files of the media library, for every visitor, and the bytes of an upload. */
export const { answer: mediaFile, receive: mediaUpload } = mediaFiles

/** Runs after the route rules wrote their headers, so the admin's policy joins the app's instead of replacing it. */
export const adminFrames = definePlugin((server) => {
  server.hooks.hook("beforeResponse", (event, response) => withAdminPolicy(admin, event, response))
})
