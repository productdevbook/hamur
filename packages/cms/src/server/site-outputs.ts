/// <reference path="../env.d.ts" />
import { blocksFingerprint } from "#hamur/cms/blocks"
import { locales } from "#hamur/cms/locales"
import { connection } from "#hamur/cms/publish"
import { llms, llmsFull, pages, publicFiles } from "#hamur/cms/outputs"
import { adminPath, baseURL } from "#hamur/cms/tenancy"
import type { ContentEntry } from "@hamur/content"
import { readGrant } from "@hamur/content/db"
import { useDatabase } from "@hamur/db/server"
import { queryCollection } from "@hamur/content/server"
import { appAnswers } from "hamur/server/internal"
import type { HamurEvent } from "hamur/server"
import { appFiles } from "./app-files.ts"
import { isPublicFile } from "./feeds.ts"
import { createOutputs } from "./outputs.ts"
import { siteCollections } from "./site-api.ts"
import { searchIndexes } from "./site-search.ts"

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
  blocksFingerprint,
  ...(locales ? { locales } : {}),
  files: appFiles,
  database: () => useDatabase(connection),
  query: (event, name) => queryCollection<ContentEntry>(event, name as never),
  granted: async (event, name) => {
    const grant = await readGrant(event, name, "anyone")
    return typeof grant === "string" ? undefined : grant
  },
})

/** What the CMS answers itself at `path` of the request's site, a search index or an output, which no redirect hides. */
export const outputAt = async (event: HamurEvent, path: string): Promise<string | undefined> =>
  searchIndexes.at(path) ?? outputs.at(event, path)
