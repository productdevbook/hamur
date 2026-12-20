/// <reference path="../env.d.ts" />
import { locales } from "#hamur/cms/locales"
import { connection } from "#hamur/cms/publish"
import { admin, adminPath, baseURL, limits, login, tenancy, trailingSlash } from "#hamur/cms/tenancy"
import { canReadCollection } from "@hamur/content/server"
import { useDatabase } from "@hamur/db/server"
import { bypassCache, defineMiddleware, definePlugin } from "hamur/server"
import { appFiles } from "./app-files.ts"
import { asksDrafts } from "./entries-api.ts"
import { answerHandoff } from "./handoff.ts"
import { createPreviewHook, createRequestStep } from "./request.ts"
import { createRequestCounter } from "./requests.ts"
import { outputAt, outputs } from "./site-outputs.ts"
import { database } from "./site-databases.ts"
import { searchIndexes } from "./site-search.ts"
import { isLimited } from "./usage.ts"

const options = {
  database,
  baseURL,
  adminPath,
  trailingSlash,
  files: appFiles,
  ...(locales ? { locales } : {}),
  mayRead: canReadCollection,
  outputAt,
}
const step = createRequestStep(options)
const countRequest =
  tenancy && isLimited(limits, "requests")
    ? createRequestCounter({ ...options, database: () => useDatabase(connection), limits, login })
    : undefined

/** The CMS's request step, first in the module's request list: the count of the site's requests, its search index files, its redirects, then its outputs at run time. */
export const cmsStep = defineMiddleware(async ({ event }) => {
  const refused = await countRequest?.(event)
  if (refused) return refused
  if (asksDrafts(event, baseURL)) bypassCache(event)
  return (await searchIndexes.answer(event)) ?? (await step(event)) ?? outputs.answer(event)
})

/** `<admin.path>/handoff`, listed on that route when the app has `cms.tenancy`. */
export const handoffStep = defineMiddleware(({ event }) =>
  event.request.method === "GET" ? answerHandoff(event, admin) : undefined,
)

/** Added without `cms.tenancy`. */
export const previewHook = definePlugin(({ hooks }) => {
  hooks.hook("request", createPreviewHook(options))
})
