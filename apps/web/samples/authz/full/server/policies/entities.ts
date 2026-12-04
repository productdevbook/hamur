import { getUserSession } from "@hamur/auth/server"
import { tableEntities } from "@hamur/db/server"
import { defineEntities } from "hamur/server"
import { shareLinks } from "../shares.ts"

export default defineEntities({
  async principal(event) {
    const { user } = await getUserSession(event)
    return user ? { type: "User", id: user.id } : null
  },
  sources: {
    User: tableEntities({ table: "users", attributes: {}, parents: { role: "Role" } }),
    Document: tableEntities({
      table: "documents",
      attributes: {
        owner: { column: "owner_id", entity: "User" },
        title: "title",
        public: { column: "is_public", boolean: true },
        locked: { column: "locked", boolean: true },
      },
    }),
  },
  links: shareLinks,
})
