/// <reference path="../../env.d.ts" />
import { connection } from "#hamur/cms/publish"
import { siteTenants } from "#hamur/cms/search"
import { limits, tenancy } from "#hamur/cms/tenancy"
import { useDatabase } from "@hamur/db/server"
import { defineTask, withLock } from "hamur/server"
import { purgeTenants } from "../purge.ts"
import { recountUsage } from "../recount.ts"
import { siteExports } from "../site-exports.ts"

/** The lease of a run's lock, in seconds. */
const LEASE = 3600

export default defineTask({
  description:
    "Make the export a deleted site lacks, remove the sites deleted more than cms.tenancy.graceDays ago, set the usage of the others to what their rows are, and drop the counts of requests older than 400 days",
  async run(_payload: undefined, ctx) {
    if (!tenancy) return
    const { graceDays } = tenancy
    await withLock(
      "cms:purge",
      async () => {
        const run = { db: useDatabase(connection), log: ctx.log, signal: ctx.signal }
        await purgeTenants({ ...run, exports: siteExports, graceDays })
        await recountUsage({ ...run, limits, listed: siteTenants })
      },
      { ttl: LEASE },
    )
  },
})
