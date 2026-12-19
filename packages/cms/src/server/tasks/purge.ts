/// <reference path="../../env.d.ts" />
import { connection } from "#hamur/cms/publish"
import { tenancy } from "#hamur/cms/tenancy"
import { useDatabase } from "@hamur/db/server"
import { defineTask, withLock } from "hamur/server"
import { purgeTenants } from "../purge.ts"
import { siteExports } from "../site-exports.ts"

/** The lease of a run's lock, in seconds. */
const LEASE = 3600

export default defineTask({
  description: "Make the export a deleted site lacks, and remove the sites deleted more than cms.tenancy.graceDays ago",
  async run(_payload: undefined, ctx) {
    if (!tenancy) return
    const { graceDays } = tenancy
    await withLock(
      "cms:purge",
      () =>
        purgeTenants({
          db: useDatabase(connection),
          exports: siteExports,
          graceDays,
          log: ctx.log,
          signal: ctx.signal,
        }),
      { ttl: LEASE },
    )
  },
})
