/// <reference path="../../env.d.ts" />
import { useBlob } from "@hamur/blob/server"
import { defineTask } from "hamur/server"
import { store } from "#hamur/cms/files"
import { runExport, type ExportRun } from "../export.ts"
import { siteDatabases } from "../site-databases.ts"

const read = Object.fromEntries(Object.entries(store.collections).map(([name, { read = "everyone" }]) => [name, read]))

export default defineTask({
  description: "Write the rows, the media and the entries of one site to an archive in the blob store",
  run: (run: ExportRun, ctx) =>
    runExport(
      { db: () => siteDatabases.get(run.tenant), store: useBlob(), log: ctx.log, read, signal: ctx.signal },
      run,
    ),
})
