/// <reference path="../../env.d.ts" />
import { connection } from "#hamur/cms/publish"
import { useDatabase } from "@hamur/db/server"
import { defineTask } from "hamur/server"
import { announceEntry, type Announcement } from "../publish.ts"
import { searchIndexes } from "../site-search.ts"

export default defineTask({
  description:
    "Revalidate the cache tags of a written entry, emit cms.published or cms.unpublished and mark its version announced",
  run: (announcement: Announcement) =>
    announceEntry(useDatabase(connection), announcement, { search: searchIndexes.ask }),
})
