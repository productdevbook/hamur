/// <reference path="../../env.d.ts" />
import { connection, retentionDays } from "#hamur/cms/publish"
import { siteTenants } from "#hamur/cms/search"
import { limits, tenancy } from "#hamur/cms/tenancy"
import { useDatabase } from "@hamur/db/server"
import { defineTask, withLock } from "hamur/server"
import { purgeComments } from "../comments.ts"
import { purgeTenants } from "../purge.ts"
import { recountSite, recountUsage } from "../recount.ts"
import { purgeRevisions, revisionsKey } from "../retention.ts"
import { siteDatabases } from "../site-databases.ts"
import { siteExports } from "../site-exports.ts"
import { purgeSubmissions } from "../submissions.ts"

/** The lease of a run's lock, in seconds. */
const LEASE = 3600

export default defineTask({
  description:
    "Remove the revisions of the entries deleted for good more than cms.retentionDays ago and the messages of forms and the comments nobody approved older than a year, 30 days when marked as spam; with cms.tenancy, first make the export a deleted site lacks, remove the sites deleted more than cms.tenancy.graceDays ago, set the usage of the others to what their rows are, and drop the counts of requests older than 400 days",
  async run(_payload: undefined, ctx) {
    await withLock(
      "cms:purge",
      async () => {
        const run = { db: useDatabase(connection), log: ctx.log, signal: ctx.signal }
        if (tenancy) {
          await purgeTenants({ ...run, exports: siteExports, databases: siteDatabases, graceDays: tenancy.graceDays })
          await recountUsage({ ...run, limits, listed: siteTenants })
        }
        await purgeRevisions({ ...run, retentionDays })
        await purgeSubmissions(run)
        await purgeComments(run)
        if (tenancy)
          await siteDatabases.each({ what: "cms:purge", signal: ctx.signal }, async (db, tenant) => {
            await recountSite({ ...run, db, limits }, tenant)
            await purgeRevisions({ ...run, db, retentionDays, cursorKey: revisionsKey(tenant) })
            await purgeSubmissions({ ...run, db })
            await purgeComments({ ...run, db })
          })
      },
      { ttl: LEASE },
    )
  },
})
