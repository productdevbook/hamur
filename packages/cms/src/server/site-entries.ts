/// <reference path="../env.d.ts" />
import { blocks, schemas } from "#hamur/cms/blocks"
import { createEntryCheck } from "./entries.ts"
import { database } from "./site-databases.ts"

/** The app's one check of the rows it reads, shared by its queries, its outputs and its search indexes. */
export const checkEntries = createEntryCheck(database, { list: blocks, schemas })
