import type { CmsUsers } from "@hamur/cms/server"
import { useDatabase } from "@hamur/db/server"
import type { Account } from "./accounts.ts"

/** Nothing here proves an address yet, so `emailVerified` is false; an invitation is accepted with a verified one. */
export default (async (ids) => {
  const db = useDatabase()
  const rows = await Promise.all(ids.map((id) => db.first<Account>`select * from users where id = ${id}`))
  return rows.flatMap((row) => (row ? [{ id: row.id, name: row.name, email: row.email, emailVerified: false }] : []))
}) satisfies CmsUsers
