/// <reference path="../../env.d.ts" />
import { connection } from "#hamur/cms/publish"
import { useBlob } from "@hamur/blob/server"
import { useDatabase } from "@hamur/db/server"
import { defineTask } from "hamur/server"
import { sweepUploads } from "../media.ts"
import { runDue } from "../publish.ts"
import { rebuild, webhooks } from "../site-outgoing.ts"
import { mixedFiles, searchIndexes } from "../site-search.ts"

export default defineTask({
  description:
    "Publish the scheduled entries that are due, announce those past their unpublish time, then every write not announced yet, post cms.rebuildHook for what changed, queue the webhooks the queue did not take, try again what entries owe, keep the search indexes and drop the uploads no one completed",
  run: (_payload: undefined, ctx) => {
    const db = useDatabase(connection)
    return runDue(db, ctx.log, searchIndexes, {
      files: mixedFiles,
      webhooks,
      rebuild,
      uploads: (limits) => sweepUploads(db, useBlob(), limits),
    })
  },
})
