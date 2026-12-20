/// <reference path="../../env.d.ts" />
import { connection } from "#hamur/cms/publish"
import { useBlob } from "@hamur/blob/server"
import { tenancy } from "#hamur/cms/tenancy"
import { useDatabase } from "@hamur/db/server"
import { defineTask } from "hamur/server"
import { sweepUploads } from "../media.ts"
import { runDue, runSitesDue } from "../publish.ts"
import { siteDatabases } from "../site-databases.ts"
import { rebuild, webhooks } from "../site-outgoing.ts"
import { mixedFiles, searchIndexes } from "../site-search.ts"
import { finishSignups } from "../tenants.ts"

export default defineTask({
  description:
    "Activate the sites whose signup was cut short, publish the scheduled entries that are due, announce those past their unpublish time, then every write not announced yet, post cms.rebuildHook for what changed, queue the webhooks the queue did not take, try again what entries owe, keep the search indexes and drop the uploads no one completed",
  async run(_payload: undefined, ctx) {
    const db = useDatabase(connection)
    const outgoing = { files: mixedFiles, webhooks, rebuild }
    const sites = async () => {
      if (!tenancy) return
      await finishSignups(db, ctx.log, async (id) => {
        const [{ finishSignup }, { deps }] = await Promise.all([
          import("../admin/signup.ts"),
          import("../admin/handlers.ts"),
        ])
        await finishSignup(deps, id)
      }).catch((error: unknown) => ctx.log.error(error, "cms: the sites whose signup was cut short could not be read"))
      await runSitesDue(siteDatabases, ctx.log, {
        ...outgoing,
        search: searchIndexes.ask,
        uploads: (own, limits) => sweepUploads(own, useBlob(), limits),
      }).catch((error: unknown) =>
        ctx.log.error(error, "cms: the sites with a database of their own could not be swept"),
      )
    }
    const [ran] = await Promise.all([
      runDue(db, ctx.log, searchIndexes, {
        ...outgoing,
        uploads: (limits) => sweepUploads(db, useBlob(), limits),
      }),
      sites(),
    ])
    return ran
  },
})
