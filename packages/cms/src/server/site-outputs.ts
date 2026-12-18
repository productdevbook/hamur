/// <reference path="../env.d.ts" />
import { connection } from "#hamur/cms/publish"
import { llms, llmsFull, pages, publicFiles } from "#hamur/cms/outputs"
import { adminPath, baseURL } from "#hamur/cms/tenancy"
import type { ContentEntry } from "@hamur/content"
import { useDatabase } from "@hamur/db/server"
import { queryCollection } from "@hamur/content/server"
import { appAnswers } from "hamur/server/internal"
import { isPublicFile } from "./feeds.ts"
import { createOutputs } from "./outputs.ts"
import { siteCollections } from "./site-api.ts"

/** Whether the app itself answers `path`, in the form of `feedPath`. */
export const appAnswersAt = (path: string): boolean => isPublicFile(publicFiles, path) || appAnswers(path)

/** The app's outputs of its db page collections and of those its sites made in the admin. */
export const outputs = createOutputs({
  pages,
  collections: siteCollections,
  answered: appAnswersAt,
  baseURL,
  adminPath,
  llms,
  llmsFull,
  database: () => useDatabase(connection),
  query: (event, name) => queryCollection<ContentEntry>(event, name as never),
})
