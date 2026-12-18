/// <reference path="../../env.d.ts" />
import { blocks, schemas as blockSchemas } from "#hamur/cms/blocks"
import { admin, connection, localePath, login, maxRows, schemas } from "#hamur/cms/admin"
import { getUserSession } from "@hamur/auth/server"
import { useDatabase } from "@hamur/db/server"
import { definePlugin, useSiteConfig, type HamurEvent } from "hamur/server"
import { appFiles } from "../app-files.ts"
import { appCollections } from "../site-api.ts"
import { searchIndexes } from "../site-search.ts"
import { appAnswersAt, outputAt, outputs } from "../site-outputs.ts"
import { answerAdminApi } from "./api.ts"
import { withAdminPolicy } from "./policy.ts"
import { answerAdminPage } from "./shell.ts"
import type { AdminDeps } from "./types.ts"

/** The session's `user.id`, the id `cms_memberships` holds. */
async function userOf(event: HamurEvent): Promise<string | undefined> {
  const { user } = await getUserSession(event)
  const id = (user as { id?: unknown } | undefined)?.id
  return typeof id === "string" || typeof id === "number" ? String(id) : undefined
}

const deps: AdminDeps = {
  admin,
  schemas,
  blocks: { list: blocks, schemas: blockSchemas },
  appCollections,
  db: () => useDatabase(connection),
  user: userOf,
  tenant: (event) => useSiteConfig(event).tenant,
  login,
  searchIndex: searchIndexes.problems,
  mixed: { ...appFiles, maxRows },
  outputAt,
  answered: appAnswersAt,
  feedsSaved: outputs.forgetFeeds,
  ...(localePath ? { localePath } : {}),
}

export const adminPage = (event: HamurEvent): Promise<Response> => answerAdminPage(event, deps)

export const adminApi = (event: HamurEvent): Promise<Response> => answerAdminApi(event, deps)

/** Runs after the route rules wrote their headers, so the admin's policy joins the app's instead of replacing it. */
export const adminFrames = definePlugin((server) => {
  server.hooks.hook("beforeResponse", (event, response) => withAdminPolicy(admin, event, response))
})
