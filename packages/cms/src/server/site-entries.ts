/// <reference path="../env.d.ts" />
import { schemas } from "#hamur/cms/blocks"
import { connection } from "#hamur/cms/publish"
import { useDatabase } from "@hamur/db/server"
import { createEntryCheck } from "./entries.ts"

/** The app's one check of the rows it reads, shared by its queries, its outputs and its search indexes. */
export const checkEntries = createEntryCheck(() => useDatabase(connection), schemas)
