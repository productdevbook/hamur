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

/** The facts of the shipped policies, for an app and layers without a `server/policies/entities.ts`. */
export default defineEntities({
  principal: facts.principal,
  sources: { User: facts.users, Entry: facts.entries, Media: facts.media },
})
