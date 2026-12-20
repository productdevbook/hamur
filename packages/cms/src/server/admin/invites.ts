import type { Database } from "@hamur/db"
import { createError, useLogger, type HamurEvent, type SqlFragment } from "hamur/server"
import { escapeXml, sha256Hex, toBase64Url } from "hamur/server/internal"
import type { CmsUser } from "../../types.ts"
import { tenantMailFrom } from "../keys.ts"
import { bindAs, bindJson, iso, statement, type Bind } from "../publish.ts"
import { countedBatch, hasRoom, limitOf, overPlan } from "../usage.ts"
import { allows, mayInvite } from "./access.ts"
import { urlOf } from "./shell.ts"
import type { AdminDeps, AdminRole } from "./types.ts"

/** The refusal of a link whose invite is not open, which does not say why. */
const CLOSED_INVITE = "This invite is used, cancelled or expired. Ask for a new one."
/** The 404 of the cancel of an invite that no longer stands. */
export const GONE_INVITE = "This invite is used, cancelled or expired already"
const NO_USERS =
  "An invite is for one verified email: set cms.users in hamur.config.ts to a file that gives each user's email and emailVerified"
const NO_MAIL = "An invite is mailed: add mail() of @hamur/mail to use in hamur.config.ts"
const NO_ORIGIN =
  "An invite mails a link to this site: set site.url in hamur.config.ts, since the Host of a request may be anyone's"
export const ROLES: readonly AdminRole[] = ["admin", "editor", "author", "contributor"]

const DAYS = 7
const DAY = 86_400_000

/** One bare address, without a character JSON or HTML escapes. */
const ADDRESS = /^[^\s@"'<>&\\\x00-\x1f\x7f]+@[^\s@"'<>&\\\x00-\x1f\x7f]+$/

/** An invite that can still be accepted. */
export interface AdminInvite {
  /** The SHA-256 of its token in hex. */
  id: string
  email: string
  role: AdminRole
  /** The id of the user who sent it. */
  invitedBy: string
  expiresAt: string
}

const bad = (message: string) => createError({ status: 400, message })
const shown = (value: unknown) => JSON.stringify(value) ?? String(value)

/**
 * An address as `cms_invites` stores and compares it, ASCII letters in lower case: every other letter keeps its form, since Unicode
 * folds letters of different mailboxes together, such as the Kelvin sign and "k".
 */
export const addressOf = (email: string): string => email.replace(/[A-Z]+/g, (letters) => letters.toLowerCase())

const LABEL = /^(?!-)[a-z0-9-]{1,63}(?<!-)$/

/** The domain as a mail writes it, or `undefined` for a text that is none. */
function hostOf(domain: string): string | undefined {
  const host = /[/?#:%[\]]/.test(domain) ? undefined : URL.parse(`http://${domain}`)?.hostname
  return host !== undefined && host.length <= 253 && host.split(".").every((label) => LABEL.test(label))
    ? host
    : undefined
}

/** Whether `value` is one bare address `sendMail` takes. */
export function isMailAddress(value: unknown): value is string {
  if (typeof value !== "string" || !value.isWellFormed() || !ADDRESS.test(value)) return false
  const [local, domain] = value.split("@") as [string, string]
  const host = hostOf(domain)
  const bytes = (text: string) => new TextEncoder().encode(text).length
  return (
    !/^\.|\.$|\.\.|[()[\],;:]/.test(local) &&
    bytes(local) <= 64 &&
    host !== undefined &&
    bytes(value) <= 254 &&
    bytes(`${local}@${host}`) <= 254
  )
}

/** The `email`, as it is stored, and `role` of an invite. */
export function inviteOf({ email, role }: Record<string, unknown>): { email: string; role: AdminRole } {
  if (!isMailAddress(email)) throw bad(`email must be one address, such as "ada@example.com" (got ${shown(email)})`)
  return { email: addressOf(email), role: roleOf(role) }
}

/** A `role` as a body sends it, or the 400. */
export function roleOf(role: unknown): AdminRole {
  if (!ROLES.includes(role as AdminRole))
    throw bad(`role must be "admin", "editor", "author" or "contributor" (got ${shown(role)})`)
  return role as AdminRole
}

/** What the file of `cms.users` says now of `ids`, by id; a user it does not know is left out. */
export async function knownUsers({ users }: AdminDeps, ids: readonly string[]): Promise<Map<string, CmsUser>> {
  if (!users || !ids.length) return new Map()
  const asked = new Set(ids)
  return new Map([...(await users(ids))].filter(({ id }) => asked.has(id)).map((user) => [user.id, user]))
}

/** Why no one can be invited to the request's site, if so. */
export function noInvites(event: HamurEvent, { users, mail, site }: AdminDeps): string | undefined {
  if (!users) return NO_USERS
  if (!mail) return NO_MAIL
  return site(event).origin === undefined ? NO_ORIGIN : undefined
}

type InviteRow = { token_hash: string; email: string; role: AdminRole; invited_by: string; expires_at: unknown }

const inviteOfRow = (row: InviteRow): AdminInvite => ({
  id: row.token_hash,
  email: row.email,
  role: row.role,
  invitedBy: row.invited_by,
  expiresAt: iso(row.expires_at)!,
})

/** The invites of the request's site that are open and whose role its user may invite. */
export async function listInvites(event: HamurEvent, deps: AdminDeps): Promise<AdminInvite[]> {
  const tenant = deps.tenant(event)
  const rows = await deps.db()
    .sql<InviteRow>`SELECT token_hash, email, role, invited_by, expires_at FROM cms_invites WHERE tenant_id = ${tenant} AND expires_at > ${new Date()} ORDER BY email, token_hash`
  const shown = await Promise.all(
    rows.map(
      async ({ role, invited_by }) =>
        (await allows(event, tenant, "Cms::users", { role })) && (await mayInvite(event, tenant, invited_by, role)),
    ),
  )
  return rows.filter((_, index) => shown[index]).map(inviteOfRow)
}

/** The invite `id` of `tenant` that is neither used, cancelled nor expired, whatever its sender may do now. */
export async function standingInvite(db: Database, tenant: string, id: string): Promise<AdminInvite | undefined> {
  const row =
    await db.first<InviteRow>`SELECT token_hash, email, role, invited_by, expires_at FROM cms_invites WHERE tenant_id = ${tenant} AND token_hash = ${id} AND expires_at > ${new Date()}`
  return row ? inviteOfRow(row) : undefined
}

/** The invites to `email`, as `addressOf` gives it, that are neither used, cancelled nor expired. */
async function invitesTo(db: Database, tenant: string, email: string): Promise<AdminInvite[]> {
  const rows =
    await db.sql<InviteRow>`SELECT token_hash, email, role, invited_by, expires_at FROM cms_invites WHERE tenant_id = ${tenant} AND email = ${email} AND expires_at > ${new Date()}`
  return rows.map(inviteOfRow)
}

/** Whether `one` is newer than `two`, an order every request gives two invites of an address. */
const isNewer = (one: AdminInvite, two: AdminInvite): boolean =>
  one.expiresAt === two.expiresAt ? one.id > two.id : one.expiresAt > two.expiresAt

function mailBody(site: string, url: string, expiresAt: Date): string {
  const until = expiresAt.toISOString().slice(0, 16).replace("T", " ")
  return `<!doctype html><html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width"></head><body><p>You are invited to edit ${escapeXml(site)}.</p><p><a href="${escapeXml(url)}">Accept the invite</a></p><p>The link works once, until ${until} UTC. If you did not expect it, ignore this email.</p></body></html>`
}

/**
 * Invites `email` to the request's site: a row with the SHA-256 of a token, its audit row, and the mail that alone holds the token.
 * It replaces the older ones to the address whose role `user` may invite; a mail that could not be sent leaves no invite, and neither
 * does one that a newer invite, sent at the same moment, replaces: that is a 409. A site that has the members its plan allows is a 403.
 */
export async function sendInvite(
  event: HamurEvent,
  deps: AdminDeps,
  user: string,
  { email, role }: { email: string; role: AdminRole },
): Promise<AdminInvite> {
  const missing = noInvites(event, deps)
  if (missing !== undefined) throw createError({ status: 501, message: missing })
  const db = deps.db()
  const tenant = deps.tenant(event)
  const limit = await limitOf(db, tenant, deps.limits, "users")
  if (limit !== undefined) {
    const members = await db.first<{
      value: number | string
    }>`SELECT value FROM cms_usage WHERE tenant_id = ${tenant} AND metric = 'users'`
    if (Number(members?.value ?? 0) >= limit) throw overPlan(limit, "users")
  }
  const site = deps.site(event)
  const token = toBase64Url(crypto.getRandomValues(new Uint8Array(32)))
  const hash = await sha256Hex(token)
  const now = new Date()
  const before = await invitesTo(db, tenant, email)
  const expiresAt = new Date(
    Math.max(now.getTime() + DAYS * DAY, ...before.map((older) => Date.parse(older.expiresAt) + 1)),
  )
  const invite: AdminInvite = { id: hash, email, role, invitedBy: user, expiresAt: expiresAt.toISOString() }
  const audit = crypto.randomUUID()
  const note = statement(
    (bind, dialect) =>
      `INSERT INTO cms_audit (tenant_id, id, at, user_id, action, detail) VALUES (${bind(tenant)}, ${bind(audit)}, ${bind(now)}, ${bind(user)}, 'invite', ${bindJson(bind, dialect, { email, role })})`,
  )
  await db.batch([
    db.run`INSERT INTO cms_invites (tenant_id, token_hash, email, role, invited_by, expires_at) VALUES (${tenant}, ${hash}, ${email}, ${role}, ${user}, ${expiresAt})`,
    db.run`${note}`,
  ])
  const withdraw = () =>
    db.batch([
      db.run`DELETE FROM cms_invites WHERE tenant_id = ${tenant} AND token_hash = ${hash}`,
      db.run`DELETE FROM cms_audit WHERE tenant_id = ${tenant} AND id = ${audit}`,
    ])
  const url = `${site.origin}${urlOf(deps.admin.baseURL, deps.admin.path)}/invite?token=${token}`
  try {
    const from = await tenantMailFrom(db, tenant)
    await deps.mail!(
      {
        to: { address: email },
        ...(from === undefined ? {} : { from }),
        subject: `You are invited to edit ${site.name}`,
        html: mailBody(site.name, url, expiresAt),
      },
      { queue: false },
    )
  } catch (error) {
    await withdraw()
    const reason = (error instanceof Error ? error.message : String(error))
      .replaceAll(token, "<token>")
      .replaceAll(email, "<email>")
    useLogger().child({ name: "cms" }).error(`cms: an invite to ${tenant} was not mailed: ${reason}`)
    throw createError({ status: 502, message: "The invite could not be mailed; try again" })
  }
  const open = await invitesTo(db, tenant, email)
  const others = open.filter(({ id }) => id !== hash)
  for (const other of others)
    if (isNewer(other, invite) && (await mayInvite(event, tenant, other.invitedBy, role))) {
      await withdraw()
      throw createError({
        status: 409,
        message: `Another invite to ${email} was sent at the same moment; only the newest one is kept`,
      })
    }
  if (others.length === open.length)
    throw createError({
      status: 409,
      message: `The invite to ${email} was used, cancelled or replaced while it was mailed`,
    })
  for (const other of others)
    if (isNewer(invite, other) && (await allows(event, tenant, "Cms::users", { role: other.role })))
      await db.run`DELETE FROM cms_invites WHERE tenant_id = ${tenant} AND token_hash = ${other.id}`
  await db.run`DELETE FROM cms_invites WHERE tenant_id = ${tenant} AND expires_at <= ${now}`
  return invite
}

/** An invite the request's user may accept, or the refusal. */
export type InviteCheck = { invite: AdminInvite } | { status: 400 | 403; message: string }

/** The invite of `token` while it is open: its row stands, its days last and its sender may still invite its role. */
export async function openInvite(event: HamurEvent, deps: AdminDeps, token: string): Promise<InviteCheck> {
  const tenant = deps.tenant(event)
  const invite = await standingInvite(deps.db(), tenant, await sha256Hex(token))
  if (!invite || !(await mayInvite(event, tenant, invite.invitedBy, invite.role)))
    return { status: 400, message: CLOSED_INVITE }
  return { invite }
}

/** `openInvite` for `user`, whose verified email, as `cms.users` says now, must be the one invited. */
export async function inviteFor(event: HamurEvent, deps: AdminDeps, token: string, user: string): Promise<InviteCheck> {
  const open = await openInvite(event, deps, token)
  if (!("invite" in open)) return open
  const { email } = open.invite
  const known = (await knownUsers(deps, [user])).get(user)
  if (known?.email === undefined || addressOf(known.email) !== email)
    return {
      status: 403,
      message: `This invite is for ${email}. Sign in with the account of that address, then open the link again.`,
    }
  if (known.emailVerified !== true)
    return { status: 403, message: `Confirm ${email} in your account first, then open this link again.` }
  return open
}

/** The condition of an invite that still stands, and the statement that makes two batches on it wait for each other. */
function standing(tenant: string, id: string, now: Date) {
  const open = (bind: Bind) => `tenant_id = ${bind(tenant)} AND token_hash = ${bind(id)} AND expires_at > ${bind(now)}`
  return { open, lock: statement((bind) => `UPDATE cms_invites SET expires_at = expires_at WHERE ${open(bind)}`) }
}

/** Runs `steps` and the delete of the invite as one `db.batch`; whether it was there to delete, of two at once for one of them. */
async function useUp(
  db: Database,
  { open, lock }: ReturnType<typeof standing>,
  steps: SqlFragment[],
): Promise<boolean> {
  const used = statement((bind) => `DELETE FROM cms_invites WHERE ${open(bind)}`)
  const all = db.dialect === "sqlite" ? [...steps, used] : [lock, ...steps, used]
  const written = await db.batch(all.map((step) => db.run`${step}`))
  return (written.at(-1) as { changes: number }).changes > 0
}

/** The statement that counts the members of a site. */
export const countMembers = (tenant: string): SqlFragment =>
  statement(
    (bind) =>
      `UPDATE cms_usage SET value = (SELECT COUNT(*) FROM cms_memberships WHERE tenant_id = ${bind(tenant)}) WHERE tenant_id = ${bind(tenant)} AND metric = 'users'`,
  )

/**
 * Makes `user` a member of the request's site with the role of the invite and deletes the invite; a user who is one already keeps the
 * role. Every check of `inviteFor` is made again. On a site that has the members its plan allows it is a 403, and the invite stays. The
 * role the user has then.
 */
export async function acceptInvite(
  event: HamurEvent,
  deps: AdminDeps,
  token: string,
  user: string,
): Promise<{ role: AdminRole }> {
  const checked = await inviteFor(event, deps, token, user)
  if (!("invite" in checked)) throw createError(checked)
  const db = deps.db()
  const tenant = deps.tenant(event)
  const now = new Date()
  const invite = standing(tenant, checked.invite.id, now)
  const limit = await limitOf(db, tenant, deps.limits, "users")
  const isMember = (bind: Bind) =>
    `EXISTS (SELECT 1 FROM cms_memberships WHERE tenant_id = ${bind(tenant)} AND user_id = ${bind(user)})`
  const member = statement((bind, dialect) => {
    const columns = `tenant_id, ${bindAs(bind, dialect, user, "text")}, role, ${bindAs(bind, dialect, now, "timestamptz")}`
    const kept =
      dialect === "mysql"
        ? "ON DUPLICATE KEY UPDATE role = cms_memberships.role"
        : "ON CONFLICT (tenant_id, user_id) DO NOTHING"
    return `INSERT INTO cms_memberships (tenant_id, user_id, role, created_at) SELECT ${columns} FROM cms_invites WHERE ${invite.open(bind)}${limit === undefined ? "" : ` AND ${hasRoom(bind, tenant, "users", limit)}`} ${kept}`
  })
  const audit = statement((bind, dialect) => {
    const id = bindAs(bind, dialect, crypto.randomUUID(), "text")
    const at = bindAs(bind, dialect, now, "timestamptz")
    return `INSERT INTO cms_audit (tenant_id, id, at, user_id, action) SELECT tenant_id, ${id}, ${at}, ${bindAs(bind, dialect, user, "text")}, 'join' FROM cms_invites WHERE ${invite.open(bind)} AND ${isMember(bind)}`
  })
  const used = statement((bind) => `DELETE FROM cms_invites WHERE ${invite.open(bind)} AND ${isMember(bind)}`)
  const steps = [...(db.dialect === "sqlite" ? [] : [invite.lock]), member, audit, used]
  const { results, isFull } = await countedBatch(
    db,
    { tenant, metric: "users", limit, count: countMembers(tenant) },
    steps,
  )
  if (results.at(-1)!.changes === 0)
    throw isFull && (await standingInvite(db, tenant, checked.invite.id))
      ? overPlan(limit!, "users")
      : bad(CLOSED_INVITE)
  const row = await db.first<{
    role: AdminRole
  }>`SELECT role FROM cms_memberships WHERE tenant_id = ${tenant} AND user_id = ${user}`
  return { role: row?.role ?? checked.invite.role }
}

/** Deletes the invite with its audit row; `false` when it no longer stands. */
export async function cancelInvite(
  db: Database,
  tenant: string,
  user: string,
  { id, email, role }: AdminInvite,
): Promise<boolean> {
  const now = new Date()
  const invite = standing(tenant, id, now)
  const audit = statement((bind, dialect) => {
    const columns = [
      "tenant_id",
      bindAs(bind, dialect, crypto.randomUUID(), "text"),
      bindAs(bind, dialect, now, "timestamptz"),
      bindAs(bind, dialect, user, "text"),
      "'uninvite'",
      bindJson(bind, dialect, { email, role }),
    ]
    return `INSERT INTO cms_audit (tenant_id, id, at, user_id, action, detail) SELECT ${columns.join(", ")} FROM cms_invites WHERE ${invite.open(bind)}`
  })
  return useUp(db, invite, [audit])
}
