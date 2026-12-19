/// <reference path="../../env.d.ts" />
import { connection } from "#hamur/cms/publish"
import { useDatabase } from "@hamur/db/server"
import { defineTask } from "hamur/server"
import { announceMedia, type MediaAnnouncement } from "../media-writes.ts"
import { announceMenus, type MenuAnnouncement } from "../menus.ts"
import { announceEntry, type Announcement } from "../publish.ts"
import { rebuild, webhooks } from "../site-outgoing.ts"
import { mixedFiles, searchIndexes } from "../site-search.ts"

export default defineTask({
  description:
    "Revalidate the cache tags of a written entry, send the site's webhooks, mark its version announced, post cms.rebuildHook and emit cms.published or cms.unpublished, or revalidate the menus or the media library of a tenant",
  run: (announcement: Announcement | MenuAnnouncement | MediaAnnouncement) => {
    const db = useDatabase(connection)
    if ("media" in announcement) return announceMedia(db, announcement, rebuild)
    return "menus" in announcement
      ? announceMenus(db, announcement, rebuild)
      : announceEntry(db, announcement, {
          files: mixedFiles,
          search: searchIndexes.ask,
          webhooks: webhooks?.send,
          rebuild,
        })
  },
})
