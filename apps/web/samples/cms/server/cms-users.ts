import type { CmsUsers } from "@hamur/cms/server"
import { useDatabase } from "@hamur/db/server"

interface UserRow {
  id: number
  name: string
  email: string
  verified_at: string | null
  is_staff: number
}

export default (async (ids) => {
  const db = useDatabase()
  const rows = await Promise.all(
    ids.map((id) => db.first<UserRow>`SELECT id, name, email, verified_at, is_staff FROM users WHERE id = ${id}`),
  )
  return rows.flatMap((row) =>
    row
      ? [
          {
            id: String(row.id),
            name: row.name,
            email: row.email,
            emailVerified: row.verified_at !== null,
            platform: row.is_staff === 1,
          },
        ]
      : [],
  )
}) satisfies CmsUsers
