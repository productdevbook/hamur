/// <reference path="../../env.d.ts" />
import { admin, connection, loadMail, loadUsers, localePath, login, maxRows, schemas } from "#hamur/cms/admin"
import { useDatabase } from "@hamur/db/server"
import { definePlugin, useSiteConfig, type HamurEvent } from "hamur/server"
import { appFiles } from "../app-files.ts"
import { appCollections } from "../site-api.ts"
import { searchIndexes } from "../site-search.ts"
import { appAnswersAt, outputAt, outputs } from "../site-outputs.ts"
import { answerAdminApi } from "./api.ts"
import { withAdminPolicy } from "./policy.ts"
import { sessionUser } from "./session-user.ts"
import { answerAdminPage } from "./shell.ts"
import type { AdminDeps } from "./types.ts"

const deps: AdminDeps = {
  admin,
  schemas,
  appCollections,
  db: () => useDatabase(connection),
  user: sessionUser,
  tenant: (event) => useSiteConfig(event).tenant,
  site: (event) => {
    const { url, name } = useSiteConfig(event)
    const { origin, host } = new URL(url ?? event.request.url)
    return { origin, name: name ?? host }
  },
  ...(loadMail ? { mail: async (message) => (await loadMail!()).sendMail(message) } : {}),
  ...(loadUsers ? { users: async (ids) => (await loadUsers!()).default(ids) } : {}),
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
