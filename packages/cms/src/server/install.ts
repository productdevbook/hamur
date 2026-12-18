import { setDbStore } from "@hamur/content/db"
import { useDatabase } from "@hamur/db/server"
import { definePlugin } from "hamur/server"
import { createEntryStore } from "./entries.ts"

/** The server plugin that answers the collections with `store: "db"` from `cms_entries` on `connection`. */
export const installEntries = (connection: string) =>
  definePlugin(() => setDbStore(createEntryStore({ database: () => useDatabase(connection) })))
