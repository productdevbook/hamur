/// <reference path="../../env.d.ts" />
import { defineEntities, useSiteConfig } from "hamur/server"
import { requestUser } from "../admin/session-user.ts"
import { appFiles } from "../app-files.ts"
import { createFacts } from "../facts.ts"
import { database } from "../site-databases.ts"

const facts = createFacts({
  database,
  user: requestUser,
  tenant: (event) => useSiteConfig(event).tenant,
  files: appFiles,
})

/** Who a check of an action of the CMS acts as, and the facts of its types. */
export default defineEntities({
  principal: facts.principal,
  sources: { "Cms::User": facts.users, "Cms::Entry": facts.entries, "Cms::Media": facts.media },
})
