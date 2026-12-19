/// <reference path="../../env.d.ts" />
import { connection } from "#hamur/cms/publish"
import { useBlob } from "@hamur/blob/server"
import { tenancy } from "#hamur/cms/tenancy"
import { useDatabase } from "@hamur/db/server"
import { defineTask } from "hamur/server"
import { sweepUploads } from "../media.ts"
import { runDue } from "../publish.ts"
import { rebuild, webhooks } from "../site-outgoing.ts"
import { mixedFiles, searchIndexes } from "../site-search.ts"
import { finishSignups } from "../tenants.ts"

export default defineTask({
  description:
    "Activate the sites whose signup was cut short, publish the scheduled entries that are due, announce those past their unpublish time, then every write not announced yet, post cms.rebuildHook for what changed, queue the webhooks the queue did not take, try again what entries owe, keep the search indexes and drop the uploads no one completed",
  async run(_payload: undefined, ctx) {
    const db = useDatabase(connection)
    if (tenancy?.isolation === "rows")
      await finishSignups(db, ctx.log).catch((error: unknown) =>
        ctx.log.error(error, "cms: the sites whose signup was cut short could not be read"),
      )
    return runDue(db, ctx.log, searchIndexes, {
      files: mixedFiles,
      webhooks,
      rebuild,
      uploads: (limits) => sweepUploads(db, useBlob(), limits),
    })
  },
})
