/// <reference path="../../env.d.ts" />
import { connection } from "#hamur/cms/publish"
import { useDatabase } from "@hamur/db/server"
import { defineTask } from "hamur/server"
import { runDue } from "../publish.ts"

export default defineTask({
  description:
    "Publish the scheduled entries that are due, announce those past their unpublish time, then every write not announced yet",
  run: (_payload: undefined, ctx) => runDue(useDatabase(connection), ctx.log),
})
