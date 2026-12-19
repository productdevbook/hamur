/// <reference path="../../env.d.ts" />
import { connection } from "#hamur/cms/publish"
import { useBlob } from "@hamur/blob/server"
import { useDatabase } from "@hamur/db/server"
import { defineTask } from "hamur/server"
import { runExport, type ExportRun } from "../export.ts"

export default defineTask({
  description: "Write the rows, the media and the entries of one site to an archive in the blob store",
  run: (run: ExportRun, ctx) =>
    runExport({ db: useDatabase(connection), store: useBlob(), log: ctx.log, signal: ctx.signal }, run),
})
