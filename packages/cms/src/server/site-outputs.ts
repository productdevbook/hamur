/// <reference path="../env.d.ts" />
import { connection } from "#hamur/cms/publish"
import { llms, llmsFull, pages } from "#hamur/cms/outputs"
import { adminPath, baseURL } from "#hamur/cms/tenancy"
import type { ContentEntry } from "@hamur/content"
import { useDatabase } from "@hamur/db/server"
import { queryCollection } from "@hamur/content/server"
import type { HamurEvent } from "hamur/server"
import { createOutputs } from "./outputs.ts"
import { searchIndexes } from "./site-search.ts"

/** The app's outputs of its db page collections. */
export const outputs = createOutputs({
  pages,
  baseURL,
  adminPath,
  llms,
  llmsFull,
  database: () => useDatabase(connection),
  query: (event, name) => queryCollection<ContentEntry>(event, name as never),
})

/** What the CMS answers itself at `path` of the request's site, a search index or an output, which no redirect hides. */
export const outputAt = async (event: HamurEvent, path: string): Promise<string | undefined> =>
  searchIndexes.at(path) ?? outputs.at(event, path)
