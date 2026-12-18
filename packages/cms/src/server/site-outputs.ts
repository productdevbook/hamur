/// <reference path="../env.d.ts" />
import { connection } from "#hamur/cms/publish"
import { pages } from "#hamur/cms/outputs"
import { adminPath, baseURL } from "#hamur/cms/tenancy"
import * as llms from "#hamur/content/llms"
import llmsFull from "#hamur/content/llms-full"
import { useDatabase } from "@hamur/db/server"
import { queryCollection } from "@hamur/content/server"
import { createOutputs } from "./outputs.ts"

/** The app's outputs of its db page collections. */
export const outputs = createOutputs({
  pages,
  baseURL,
  adminPath,
  llms,
  llmsFull,
  database: () => useDatabase(connection),
  query: (event, name) => queryCollection(event, name),
})
