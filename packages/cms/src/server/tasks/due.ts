/// <reference path="../../env.d.ts" />
import { connection } from "#hamur/cms/publish"
import { useDatabase } from "@hamur/db/server"
import { defineTask } from "hamur/server"
import { runDue } from "../publish.ts"
import { rebuild, webhooks } from "../site-outgoing.ts"
import { mixedFiles, searchIndexes } from "../site-search.ts"

export default defineTask({
  description:
    "Publish the scheduled entries that are due, announce those past their unpublish time, then every write not announced yet, post cms.rebuildHook for what changed, queue the webhooks the queue did not take, try again what entries owe and keep the search indexes",
  run: (_payload: undefined, ctx) =>
    runDue(useDatabase(connection), ctx.log, searchIndexes, { files: mixedFiles, webhooks, rebuild }),
})
