/// <reference path="../../env.d.ts" />
import { connection } from "#hamur/cms/publish"
import { useBlob } from "@hamur/blob/server"
import { useDatabase } from "@hamur/db/server"
import { defineTask } from "hamur/server"
import { sweepUploads } from "../media.ts"
import { runDue } from "../publish.ts"
import { searchIndexes } from "../site-search.ts"

export default defineTask({
  description:
    "Publish the scheduled entries that are due, announce those past their unpublish time, then every write not announced yet, keep the search indexes, and drop the uploads no one completed",
  async run(_payload: undefined, ctx) {
    const ran = await runDue(useDatabase(connection), ctx.log, searchIndexes)
    if (ran) await sweepUploads(useDatabase(connection), useBlob(), { log: ctx.log })
    return ran
  },
})
