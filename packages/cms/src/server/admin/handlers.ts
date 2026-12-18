/// <reference path="../../env.d.ts" />
import { admin, connection } from "#hamur/cms/admin"
import { redirect } from "#hamur/auth/guards"
import { getUserSession } from "@hamur/auth/server"
import { useDatabase } from "@hamur/db/server"
import { useSiteConfig, type HamurEvent } from "hamur/server"
import { answerAdminApi } from "./api.ts"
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
  db: () => useDatabase(connection),
  user: userOf,
  tenant: (event) => useSiteConfig(event).tenant,
  login: redirect.login,
}

export const adminPage = (event: HamurEvent): Promise<Response> => answerAdminPage(event, deps)

export const adminApi = (event: HamurEvent): Promise<Response> => answerAdminApi(event, deps)
