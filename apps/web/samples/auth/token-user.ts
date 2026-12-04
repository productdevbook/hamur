import type { User } from "@hamur/auth"
import { findUserById } from "./users.ts"

export default async function tokenUser(userId: string): Promise<User | null> {
  const record = await findUserById(userId)
  return record ? { id: record.id, name: record.name, role: record.role } : null
}
