/// <reference path="../env.d.ts" />
import { connection } from "#hamur/cms/publish"
import { admin, adminPath, baseURL, trailingSlash } from "#hamur/cms/tenancy"
import { useDatabase } from "@hamur/db/server"
import { defineMiddleware } from "hamur/server"
import { appFiles } from "./app-files.ts"
import { answerHandoff } from "./handoff.ts"
import { createRequestStep } from "./request.ts"

const step = createRequestStep({
  database: () => useDatabase(connection),
  baseURL,
  adminPath,
  trailingSlash,
  files: appFiles,
})

/** The CMS's request step, first in the module's request list. */
export const cmsStep = defineMiddleware(({ event }) => step(event))

/** `<admin.path>/handoff`, listed on that route when the app has `cms.tenancy`. */
export const handoffStep = defineMiddleware(({ event }) =>
  event.request.method === "GET" ? answerHandoff(event, admin) : undefined,
)
