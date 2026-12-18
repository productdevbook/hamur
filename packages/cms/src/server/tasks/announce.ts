/// <reference path="../../env.d.ts" />
import { connection } from "#hamur/cms/publish"
import { useDatabase } from "@hamur/db/server"
import { defineTask } from "hamur/server"
import { announceMenus, type MenuAnnouncement } from "../menus.ts"
import { announceEntry, type Announcement } from "../publish.ts"
import { searchIndexes } from "../site-search.ts"

export default defineTask({
  description:
    "Revalidate the cache tags of a written entry, emit cms.published or cms.unpublished and mark its version announced, or revalidate the menus of a tenant",
  run: (announcement: Announcement | MenuAnnouncement) => {
    const db = useDatabase(connection)
    return "menus" in announcement
      ? announceMenus(db, announcement)
      : announceEntry(db, announcement, { search: searchIndexes.ask })
  },
})
