import type { Database } from "@hamur/db"
import { createError, type CursorPage, type HamurEvent } from "hamur/server"
import { bindAs, bindJson, iso, statement, type Bind } from "../publish.ts"
import { countedBatch } from "../usage.ts"
import { allow, allows } from "./access.ts"
import { unlocked } from "./domains.ts"
import { addressOf, countMembers, knownUsers, ROLES } from "./invites.ts"
import type { AdminDeps, AdminRole } from "./types.ts"

/** The rows one page of the admin's list holds. */
export const MEMBER_PAGE = 50

export const LAST_ADMIN = "A site needs at least one admin"

/** A member of a site, as the users page shows one. */
export interface AdminMember {
  /** The user's id. */
  id: string
  /** The name and the email the file of `cms.users` gives; unset without the file and for a user it does not know. */
  name?: string
  email?: string
  role: AdminRole
  joinedAt: string
}

/** What `GET members` answers; `roles` are those the request's user may give and take. */
export interface ListedMembers extends CursorPage<AdminMember> {
  roles: AdminRole[]
}

type Member = Pick<AdminMember, "id" | "role">

/** One page of the members of the request's site, by id; the cursor of the next is the last id of this one. */
export async function listMembers(event: HamurEvent, deps: AdminDeps, after: string = ""): Promise<ListedMembers> {
  const tenant = deps.tenant(event)
  const rows = await deps.db().sql<{
    user_id: string
    role: AdminRole
    created_at: unknown
  }>`SELECT user_id, role, created_at FROM cms_memberships WHERE tenant_id = ${tenant} AND user_id > ${after} ORDER BY user_id LIMIT ${MEMBER_PAGE + 1}`
  const page = rows.slice(0, MEMBER_PAGE)
  const known = await knownUsers(
    deps,
    page.map(({ user_id }) => user_id),
  )
  const items = page.map(({ user_id, role, created_at }): AdminMember => {
    const { name, email } = known.get(user_id) ?? {}
    return {
      id: user_id,
      ...(name === undefined ? {} : { name }),
      ...(email === undefined ? {} : { email }),
      role,
      joinedAt: iso(created_at)!,
    }
  })
  const may = await Promise.all(ROLES.map((role) => allows(event, tenant, "Cms::users", { role })))
  return {
    items,
    nextCursor: rows.length > MEMBER_PAGE ? items.at(-1)!.id : null,
    roles: ROLES.filter((_, index) => may[index]),
  }
}

async function readMember(db: Database, tenant: string, id: string): Promise<Member | undefined> {
  const row = await db.first<{
    role: AdminRole
  }>`SELECT role FROM cms_memberships WHERE tenant_id = ${tenant} AND user_id = ${id}`
  return row && { id, role: row.role }
}

const noMember = (id: string) => createError({ status: 404, message: `no member ${JSON.stringify(id)} on this site` })

/**
 * Gives `member` the role `to`, or removes it, then with the invites to `email`, and writes the audit row, as one `db.batch`. Every
 * statement asks for the role the policies were asked with, and one that takes an admin for another admin. The locks take the rows of
 * the site's admins, so of two that take an admin each at once the second sees what the first left, and before them the count of the
 * members, for a removal, and the invites, in the order an accept takes them.
 */
async function writeMember(
  db: Database,
  tenant: string,
  user: string,
  member: Member,
  { to, email }: { to?: AdminRole; email?: string },
): Promise<void> {
  const takesAdmin = member.role === "admin" && to !== "admin"
  const held = (bind: Bind) => {
    const row = `tenant_id = ${bind(tenant)} AND user_id = ${bind(member.id)} AND role = ${bind(member.role)}`
    // MySQL reads the table a statement changes only through a derived table it stores, which DISTINCT makes it do
    return takesAdmin
      ? `${row} AND EXISTS (SELECT 1 FROM (SELECT DISTINCT user_id FROM cms_memberships WHERE tenant_id = ${bind(tenant)} AND role = 'admin' AND user_id <> ${bind(member.id)}) others)`
      : row
  }
  const invites = (bind: Bind) => `tenant_id = ${bind(tenant)} AND email = ${bind(email!)}`
  const lockInvites = statement((bind) => `UPDATE cms_invites SET expires_at = expires_at WHERE ${invites(bind)}`)
  const uninvite = statement(
    (bind) =>
      `DELETE FROM cms_invites WHERE ${invites(bind)} AND EXISTS (SELECT 1 FROM cms_memberships WHERE ${held(bind)})`,
  )
  const lock = statement(
    (bind) =>
      `UPDATE cms_memberships SET role = role WHERE tenant_id = ${bind(tenant)} AND (role = 'admin' OR user_id = ${bind(member.id)})`,
  )
  const audit = statement((bind, dialect) => {
    const detail =
      to === undefined ? { user: member.id, role: member.role } : { user: member.id, from: member.role, to }
    const columns = [
      "tenant_id",
      bindAs(bind, dialect, crypto.randomUUID(), "text"),
      bindAs(bind, dialect, new Date(), "timestamptz"),
      bindAs(bind, dialect, user, "text"),
      to === undefined ? "'remove'" : "'role'",
      bindJson(bind, dialect, detail),
    ]
    return `INSERT INTO cms_audit (tenant_id, id, at, user_id, action, detail) SELECT ${columns.join(", ")} FROM cms_memberships WHERE ${held(bind)}`
  })
  const change = statement((bind) =>
    to === undefined
      ? `DELETE FROM cms_memberships WHERE ${held(bind)}`
      : `UPDATE cms_memberships SET role = ${bind(to)} WHERE ${held(bind)}`,
  )
  const steps = email === undefined ? [lock, audit, change] : [lockInvites, lock, audit, uninvite, change]
  const written =
    to === undefined
      ? (await countedBatch(db, { tenant, metric: "users", count: countMembers(tenant) }, steps)).results
      : await unlocked(() => db.batch(steps.map((step) => db.run`${step}`)))
  if (written.at(-1)!.changes > 0) return
  const now = await readMember(db, tenant, member.id)
  if (!now) throw noMember(member.id)
  throw createError({
    status: 409,
    message:
      now.role === member.role ? LAST_ADMIN : "The role of this member changed meanwhile. Reload to see the change.",
  })
}

/** Gives the member `id` of the request's site the role `to`, once `Cms::users` allows the role the member has and the new one. */
export async function changeMember(
  event: HamurEvent,
  deps: AdminDeps,
  user: string,
  id: string,
  to: AdminRole,
): Promise<{ id: string; role: AdminRole }> {
  const db = deps.db()
  const tenant = deps.tenant(event)
  const member = await readMember(db, tenant, id)
  await allow(event, tenant, "Cms::users", member ? { role: member.role } : {})
  await allow(event, tenant, "Cms::users", { role: to })
  if (!member) throw noMember(id)
  if (member.role !== to) await writeMember(db, tenant, user, member, { to })
  return { id, role: to }
}

/**
 * Takes the membership of `id` in the request's site away, once `Cms::users` allows the role the member has, and with it the invites to
 * the address `cms.users` gives for the user, of every role, since each would undo the removal.
 */
export async function removeMember(
  event: HamurEvent,
  deps: AdminDeps,
  user: string,
  id: string,
): Promise<{ id: string }> {
  const db = deps.db()
  const tenant = deps.tenant(event)
  const member = await readMember(db, tenant, id)
  await allow(event, tenant, "Cms::users", member ? { role: member.role } : {})
  if (!member) throw noMember(id)
  const email = (await knownUsers(deps, [id])).get(id)?.email
  await writeMember(db, tenant, user, member, email === undefined ? {} : { email: addressOf(email) })
  return { id }
}
