/// <reference path="../env.d.ts" />
import { connection } from "#hamur/cms/publish"
import { admin, adminPath, baseURL, trailingSlash } from "#hamur/cms/tenancy"
import { useDatabase } from "@hamur/db/server"
import { bypassCache, defineMiddleware, definePlugin } from "hamur/server"
import { appFiles } from "./app-files.ts"
import { asksDrafts } from "./entries-api.ts"
import { answerHandoff } from "./handoff.ts"
import { createPreviewHook, createRequestStep } from "./request.ts"
import { outputAt, outputs } from "./site-outputs.ts"
import { searchIndexes } from "./site-search.ts"

const options = {
  database: () => useDatabase(connection),
  baseURL,
  adminPath,
  trailingSlash,
  files: appFiles,
  outputAt,
}
const step = createRequestStep(options)

/** The CMS's request step, first in the module's request list: its search index files, its redirects, then its outputs at run time. */
export const cmsStep = defineMiddleware(async ({ event }) => {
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
