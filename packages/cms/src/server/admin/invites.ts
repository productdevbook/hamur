import type { Database } from "@hamur/db"
import { createError, useLogger, type HamurEvent } from "hamur/server"
import { escapeXml, sha256Hex, toBase64Url } from "hamur/server/internal"
import { tenantMailFrom } from "../keys.ts"
import { bindAs, bindJson, iso, statement, type Bind } from "../publish.ts"
import { urlOf } from "./shell.ts"
import type { AdminDeps, AdminRole } from "./types.ts"

/** The refusal of a link that was used, that is past its 7 days or that no invite has. */
export const USED_INVITE = "This invite is used or expired. Ask for a new one."
export const ROLES: readonly AdminRole[] = ["admin", "editor", "author", "contributor"]

const DAYS = 7
const DAY = 86_400_000

/** One bare address, without a character JSON or HTML escapes; `sendMail` checks the rest. */
const ADDRESS = /^[^\s@"'<>&\\\x00-\x1f\x7f]+@[^\s@"'<>&\\\x00-\x1f\x7f]+$/

/** An invite that can still be accepted. */
export interface AdminInvite {
  email: string
  role: AdminRole
  /** The id of the user who sent it. */
  invitedBy: string
  expiresAt: string
}

const bad = (message: string) => createError({ status: 400, message })
const shown = (value: unknown) => JSON.stringify(value) ?? String(value)

/** The `email` and `role` of an invite. */
export function inviteOf({ email, role }: Record<string, unknown>): { email: string; role: AdminRole } {
  if (typeof email !== "string" || email.length > 254 || !email.isWellFormed() || !ADDRESS.test(email))
    throw bad(`email must be one address, such as "ada@example.com" (got ${shown(email)})`)
  if (!ROLES.includes(role as AdminRole))
    throw bad(`role must be "admin", "editor", "author" or "contributor" (got ${shown(role)})`)
  return { email, role: role as AdminRole }
}

export async function listInvites(db: Database, tenant: string): Promise<AdminInvite[]> {
  const rows = await db.sql<{
    email: string
    role: AdminRole
    invited_by: string
    expires_at: unknown
  }>`SELECT email, role, invited_by, expires_at FROM cms_invites WHERE tenant_id = ${tenant} AND expires_at > ${new Date()} ORDER BY email, token_hash`
  return rows.map((row) => ({
    email: row.email,
    role: row.role,
    invitedBy: row.invited_by,
    expiresAt: iso(row.expires_at)!,
  }))
}

function mailBody(site: string, url: string, expiresAt: Date): string {
  const until = expiresAt.toISOString().slice(0, 16).replace("T", " ")
  return `<!doctype html><html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width"></head><body><p>You are invited to edit ${escapeXml(site)}.</p><p><a href="${escapeXml(url)}">Accept the invite</a></p><p>The link works once, until ${until} UTC. If you did not expect it, ignore this email.</p></body></html>`
}

/**
 * Invites `email` to the request's site: a row with the SHA-256 of a token, its audit row, and the mail that alone holds the token.
 * The invite replaces an older one of the same address; a mail that could not be sent leaves no invite.
 */
export async function sendInvite(
  event: HamurEvent,
  deps: AdminDeps,
  user: string,
  { email, role }: { email: string; role: AdminRole },
): Promise<AdminInvite> {
  if (!deps.mail)
    throw createError({
      status: 501,
      message: "An invite is mailed: add mail() of @hamur/mail to use in hamur.config.ts",
    })
  const db = deps.db()
  const tenant = deps.tenant(event)
  const site = deps.site(event)
  const token = toBase64Url(crypto.getRandomValues(new Uint8Array(32)))
  const hash = await sha256Hex(token)
  const now = new Date()
  const expiresAt = new Date(now.getTime() + DAYS * DAY)
  const audit = crypto.randomUUID()
  const note = statement(
    (bind, dialect) =>
      `INSERT INTO cms_audit (tenant_id, id, at, user_id, action, detail) VALUES (${bind(tenant)}, ${bind(audit)}, ${bind(now)}, ${bind(user)}, 'invite', ${bindJson(bind, dialect, { email, role })})`,
  )
  await db.batch([
    db.run`INSERT INTO cms_invites (tenant_id, token_hash, email, role, invited_by, expires_at) VALUES (${tenant}, ${hash}, ${email}, ${role}, ${user}, ${expiresAt})`,
    db.run`${note}`,
  ])
  const url = `${site.origin}${urlOf(deps.admin.baseURL, deps.admin.path)}/invite?token=${token}`
  try {
    const from = await tenantMailFrom(db, tenant)
    await deps.mail({
      to: { address: email },
      ...(from === undefined ? {} : { from }),
      subject: `You are invited to edit ${site.name}`,
      html: mailBody(site.name, url, expiresAt),
    })
  } catch (error) {
    await db.batch([
      db.run`DELETE FROM cms_invites WHERE tenant_id = ${tenant} AND token_hash = ${hash}`,
      db.run`DELETE FROM cms_audit WHERE tenant_id = ${tenant} AND id = ${audit}`,
    ])
    const reason = (error instanceof Error ? error.message : String(error))
      .replaceAll(token, "<token>")
      .replaceAll(email, "<email>")
    useLogger().child({ name: "cms" }).error(`cms: an invite to ${tenant} was not mailed: ${reason}`)
    throw createError({ status: 502, message: "The invite could not be mailed; try again" })
  }
  await db.run`DELETE FROM cms_invites WHERE tenant_id = ${tenant} AND token_hash <> ${hash} AND (LOWER(email) = ${email.toLowerCase()} OR expires_at <= ${now})`
  return { email, role, invitedBy: user, expiresAt: expiresAt.toISOString() }
}

/** Whether `token` can still be accepted on `tenant`. */
export async function inviteIsOpen(db: Database, tenant: string, token: string): Promise<boolean> {
  const hash = await sha256Hex(token)
  const row =
    await db.first`SELECT role FROM cms_invites WHERE tenant_id = ${tenant} AND token_hash = ${hash} AND expires_at > ${new Date()}`
  return row !== undefined && row !== null
}

/**
 * Makes `user` a member of `tenant` with the role of the invite and deletes the invite, as one `db.batch`; a user who is one already
 * keeps the role. `false` when the invite is used or expired, of two requests at once for the later one.
 */
export async function acceptInvite(db: Database, tenant: string, token: string, user: string): Promise<boolean> {
  const hash = await sha256Hex(token)
  const now = new Date()
  const open = (bind: Bind) =>
    `tenant_id = ${bind(tenant)} AND token_hash = ${bind(hash)} AND expires_at > ${bind(now)}`
  const lock = statement((bind) => `UPDATE cms_invites SET expires_at = expires_at WHERE ${open(bind)}`)
  const member = statement((bind, dialect) => {
    const columns = `tenant_id, ${bindAs(bind, dialect, user, "text")}, role, ${bindAs(bind, dialect, now, "timestamptz")}`
    const kept =
      dialect === "mysql"
        ? "ON DUPLICATE KEY UPDATE role = cms_memberships.role"
        : "ON CONFLICT (tenant_id, user_id) DO NOTHING"
    return `INSERT INTO cms_memberships (tenant_id, user_id, role, created_at) SELECT ${columns} FROM cms_invites WHERE ${open(bind)} ${kept}`
  })
  const audit = statement((bind, dialect) => {
    const id = bindAs(bind, dialect, crypto.randomUUID(), "text")
    const at = bindAs(bind, dialect, now, "timestamptz")
    return `INSERT INTO cms_audit (tenant_id, id, at, user_id, action) SELECT tenant_id, ${id}, ${at}, ${bindAs(bind, dialect, user, "text")}, 'join' FROM cms_invites WHERE ${open(bind)}`
  })
  const used = statement((bind) => `DELETE FROM cms_invites WHERE ${open(bind)}`)
  const steps = [db.run`${member}`, db.run`${audit}`, db.run`${used}`]
  const written = await db.batch(db.dialect === "sqlite" ? steps : [db.run`${lock}`, ...steps])
  return (written.at(-1) as { changes: number }).changes > 0
}
