/// <reference path="../../env.d.ts" />
import { connection } from "#hamur/cms/publish"
import { useDatabase } from "@hamur/db/server"
import { defineEntities, useSiteConfig } from "hamur/server"
import { sessionUser } from "../admin/session-user.ts"
import { appFiles } from "../app-files.ts"
import { createFacts } from "../facts.ts"

const facts = createFacts({
  database: () => useDatabase(connection),
  user: sessionUser,
  tenant: (event) => useSiteConfig(event).tenant,
  files: appFiles,
})

/** Who a check of an action of the CMS acts as, and the facts of its types. */
export default defineEntities({
  principal: facts.principal,
  sources: { "Cms::User": facts.users, "Cms::Entry": facts.entries, "Cms::Media": facts.media },
})
