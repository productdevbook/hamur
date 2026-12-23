import { useDatabase } from "@hamur/db/server"

export default async function tokenUser(id: string) {
  const account = await useDatabase().first<{ id: string; name: string; email: string }>`
    select id, name, email from users where id = ${id}`
  return account ?? null
}
