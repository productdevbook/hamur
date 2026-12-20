/// <reference path="../../env.d.ts" />
import { useBlob } from "@hamur/blob/server"
import { defineTask } from "hamur/server"
import { runExport, type ExportRun } from "../export.ts"
import { siteDatabases } from "../site-databases.ts"

export default defineTask({
  description: "Write the rows, the media and the entries of one site to an archive in the blob store",
  run: (run: ExportRun, ctx) =>
    runExport({ db: () => siteDatabases.get(run.tenant), store: useBlob(), log: ctx.log, signal: ctx.signal }, run),
})
