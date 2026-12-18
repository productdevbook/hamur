/// <reference path="../env.d.ts" />
import { connection } from "#hamur/cms/publish"
import { admin, adminPath, baseURL } from "#hamur/cms/tenancy"
import { useDatabase } from "@hamur/db/server"
import { defineMiddleware, definePlugin } from "hamur/server"
import { answerHandoff } from "./handoff.ts"
import { readPreviewLink } from "./preview.ts"
import { below, createRequestStep, inAdmin } from "./request.ts"

const step = createRequestStep({ database: () => useDatabase(connection), baseURL, adminPath })

/** The CMS's request step, first in the module's request list. */
export const cmsStep = defineMiddleware(({ event }) => step(event))

/** `<admin.path>/handoff`, listed on that route when the app has `cms.tenancy`. */
export const handoffStep = defineMiddleware(({ event }) =>
  event.request.method === "GET" ? answerHandoff(event, admin) : undefined,
)

/** Without `cms.tenancy` the app has no tenant source and so no gate: the preview link is read in the `request` hook, as early. */
export const previewHook = definePlugin(({ hooks }) => {
  hooks.hook("request", async (event) => {
    const path = below(event.url.pathname, baseURL)
    if (path !== undefined && !inAdmin(path, adminPath))
      await readPreviewLink(event, path, () => useDatabase(connection))
  })
})
