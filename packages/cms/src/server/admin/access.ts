import type { Database } from "@hamur/db"
import type { AdminRole } from "./types.ts"

export type AdminAccess =
  { state: "signed-out" } | { state: "outsider"; user: string } | { state: "member"; user: string; role: AdminRole }

export const NOT_A_MEMBER = "You are not a member of this site."

/** Whether `user` may use the admin of `tenant`: a row of `cms_memberships`. */
export async function adminAccess(db: Database, tenant: string, user: string | undefined): Promise<AdminAccess> {
  if (user === undefined) return { state: "signed-out" }
  const row = await db.first<{
    role: AdminRole
  }>`SELECT role FROM cms_memberships WHERE tenant_id = ${tenant} AND user_id = ${user}`
  return row ? { state: "member", user, role: row.role } : { state: "outsider", user }
}
