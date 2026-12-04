import { useDatabase, type Row } from "@hamur/db/server"
import type { LinkSource } from "hamur/server"

export const shareLinks: LinkSource = async ({ principal, resourceType }) => {
  if (resourceType !== "Document") return []
  const rows = await useDatabase().sql<Row<"shares">>`select document_id from shares where user_id = ${principal.id}`
  return rows.map((row) => ({
    template: "shared",
    principal,
    resource: { type: "Document", id: row.document_id },
  }))
}
