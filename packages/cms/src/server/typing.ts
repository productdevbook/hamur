import type { Database } from "@hamur/db"
import type { MdRoot } from "hamur/markdown"
import { CrdtDocument, isCrdtOp, type CrdtOp } from "hamur/markdown/internal"
import { createError, type SqlFragment } from "hamur/server"
import { sha256Hex } from "hamur/server/internal"
import { documentProblem, placeText } from "../body.ts"
import { bodyOf, documentFrom, isSameBody, mergeBody } from "../shared-body.ts"
import { assertEntryFits, ENTRY_MAX_BYTES, entrySize } from "./entry-size.ts"
import { bindAs, bindJson, changed, entryVersion, readJson, statement, type Bind, type Dialect } from "./publish.ts"

interface EntryKey {
  tenant: string
  collection: string
  id: string
}

/** The changes a version of the entry added to its shared document; of the first row, the body the document starts with. */
export interface TypingRow {
  version: number
  changes: unknown
}

/** What `POST c/<collection>/<id>/document` answers. */
export interface TypingDocument {
  form: 1
  doc: string
  /** The site of the changes the tab makes. */
  site: string
  /** The version of the entry. */
  version: number
  changes: TypingRow[]
}

/** The shared document of a body as it is stored. */
interface Typing {
  doc: string
  rows: TypingRow[]
}

/** An entry as it was read for a write or an editor. */
interface StoredBody {
  version: number
  body: unknown
}

/** What a write of a body does with the shared document: the changes it adds to `doc`, or without one the end of it. */
export interface TypingWrite {
  doc?: string
  changes?: readonly CrdtOp[]
}

/** What an editor sends in place of a body: the changes the stored document lacks. */
export interface SentTyping {
  doc: string
  changes: readonly unknown[]
}

/** A document whose changes are longer than this starts anew when its entry is opened by one member alone. */
export const TYPING_MAX = 1_000_000

const EMPTY: MdRoot = ["root", {}]
const MEMBER_SITE = /^[0-9a-f]{16}\.[\w-]{8,64}\.\d{1,9}$/
const label = ({ collection, id }: EntryKey) => `${collection}/${id}`

const userPart = async (user: string) => (await sha256Hex(user)).slice(0, 16)

/** What the sites of a tab start with: another text for each user, so no member writes as another. */
export const senderOf = async (user: string, tab: string): Promise<string> => `${await userPart(user)}.${tab}`

/** Whether every one of `changes` is of a site of the tab `sender`. */
export const isSentBy = (sender: string, changes: unknown): boolean =>
  Array.isArray(changes) &&
  changes.every((change: unknown) => {
    const site = typeof change === "object" && change !== null ? (change as { s?: unknown }).s : undefined
    return typeof site === "string" && MEMBER_SITE.test(site) && site.slice(0, site.lastIndexOf(".")) === sender
  })

const ofEntry = (bind: Bind, { tenant, collection, id }: EntryKey) =>
  `tenant_id = ${bind(tenant)} AND collection = ${bind(collection)} AND entry_id = ${bind(id)}`
const entryAt = (bind: Bind, { tenant, collection, id }: EntryKey) =>
  `tenant_id = ${bind(tenant)} AND collection = ${bind(collection)} AND id = ${bind(id)}`

async function readTyping(db: Database, { tenant, collection, id }: EntryKey): Promise<Typing | undefined> {
  const rows = await db.sql<{
    version: number | string
    doc: string
    changes: unknown
  }>`SELECT version, doc, changes FROM cms_typing WHERE tenant_id = ${tenant} AND collection = ${collection} AND entry_id = ${id} ORDER BY version`
  const doc = rows.at(-1)?.doc
  if (doc === undefined) return undefined
  return {
    doc,
    rows: rows
      .filter((row) => row.doc === doc)
      .map(({ version, changes }) => ({ version: Number(version), changes: readJson(db.dialect, changes) })),
  }
}

function documentOf({ rows: [first, ...rest] }: Typing, site: string): CrdtDocument {
  const document = new CrdtDocument(site)
  document.apply(documentFrom(first!.changes as MdRoot))
  for (const { changes } of rest) document.apply(changes as unknown[])
  return document
}

/**
 * The shared document of an entry at `version` with the body `body`; none when it says something else, as after a deploy that changed the file
 * of the entry.
 */
async function typingOf(
  db: Database,
  entry: EntryKey,
  { version, body }: StoredBody,
  site: string,
): Promise<{ typing: Typing; document: CrdtDocument } | undefined> {
  const typing = await readTyping(db, entry)
  if (!typing) return undefined
  // Another save came between the read of the entry and that of its rows.
  if (typing.rows.at(-1)!.version > version) {
    const at = await entryVersion(db, entry.tenant, entry.collection, entry.id)
    if (at !== version) throw changed(version, at)
  }
  const now = (body ?? EMPTY) as MdRoot
  if (documentProblem(typing.rows[0]!.changes, []) || documentProblem(now, [])) return undefined
  const document = documentOf(typing, site)
  const isSame =
    isSameBody(bodyOf(document), now) ||
    (typing.rows.length === 1 && isSameBody(typing.rows[0]!.changes as MdRoot, now))
  return isSame ? { typing, document } : undefined
}

/** The statements that make `body` the first row of the document `doc`, in place of `old`, while the entry is at `version`. */
function startOf(entry: EntryKey, version: number, body: MdRoot, old: string | undefined): SqlFragment[] {
  const doc = crypto.randomUUID()
  const stands = (bind: Bind) =>
    version === 0
      ? `NOT EXISTS (SELECT 1 FROM cms_entries WHERE ${entryAt(bind, entry)})`
      : `EXISTS (SELECT 1 FROM cms_entries WHERE ${entryAt(bind, entry)} AND version = ${bind(version)} AND trashed_at IS NULL)`
  return [
    ...(old === undefined
      ? []
      : [
          statement(
            (bind) => `DELETE FROM cms_typing WHERE ${ofEntry(bind, entry)} AND doc = ${bind(old)} AND ${stands(bind)}`,
          ),
        ]),
    statement((bind, dialect) => {
      const text = (value: string) => bindAs(bind, dialect, value, "text")
      const values = [
        text(entry.tenant),
        text(entry.collection),
        text(entry.id),
        String(version),
        text(doc),
        bindJson(bind, dialect, body),
      ]
      const conflict =
        dialect === "mysql" ? "ON DUPLICATE KEY UPDATE cms_typing.doc = cms_typing.doc" : "ON CONFLICT DO NOTHING"
      return `INSERT INTO cms_typing (tenant_id, collection, entry_id, version, doc, changes) SELECT ${values.join(", ")} WHERE ${stands(bind)} ${conflict}`
    }),
  ]
}

const lengthOf = ({ rows }: Typing) =>
  rows.slice(1).reduce((length, { changes }) => length + JSON.stringify(changes).length, 0)

/**
 * The shared document of an entry at `version`, whose stored body starts it when there is none; of two that ask at once both read the one that
 * was written first. One that grew past `TYPING_MAX` starts anew when `isAlone` says nobody else has the entry open.
 */
export async function openTyping(
  db: Database,
  entry: EntryKey,
  { version, body }: StoredBody,
  isAlone: () => Promise<boolean>,
): Promise<Typing> {
  const problem = body === null || body === undefined ? undefined : documentProblem(body, ["body"])
  if (problem)
    throw createError({ status: 422, message: `${label(entry)}: ${placeText(problem.path)}: ${problem.message}` })
  const found = await typingOf(db, entry, { version, body }, "reader0")
  if (found && (lengthOf(found.typing) <= TYPING_MAX || !(await isAlone()))) return found.typing
  const old = (found?.typing ?? (await readTyping(db, entry)))?.doc
  // A save that is under way would otherwise commit after the version was read and leave a document of the body before it.
  const lock = statement((bind) => `SELECT id FROM cms_entries WHERE ${entryAt(bind, entry)} FOR UPDATE`)
  const steps = startOf(entry, version, (body ?? EMPTY) as MdRoot, old).map((step) => db.run`${step}`)
  await db.batch(db.dialect === "sqlite" ? steps : [db.run`${lock}`, ...steps])
  const made = await typingOf(db, entry, { version, body }, "reader0")
  if (made) return made.typing
  throw changed(version, await entryVersion(db, entry.tenant, entry.collection, entry.id))
}

/** The rows `typing` has after `after`, all of them for another document than `doc`. */
export const rowsAfter = ({ doc, rows }: Typing, sent?: string, after?: number): TypingRow[] =>
  sent === doc && after !== undefined ? rows.filter(({ version }) => version > after) : rows

/** The site of the next change of the tab `sender`, one that no stored change is of. */
export function freeSite({ rows }: Typing, sender: string): string {
  const used = rows.slice(1).flatMap(({ changes }) => (changes as CrdtOp[]).map(({ s }) => s))
  const own = used.filter((site) => site.startsWith(`${sender}.`)).map((site) => Number(site.slice(sender.length + 1)))
  return `${sender}.${own.length ? Math.max(...own) + 1 : 0}`
}

/** The users of a site whose changes are in `changes`, but `user`, who saves them. */
async function writersOf(
  db: Database,
  tenant: string,
  changes: readonly CrdtOp[],
  user: string | null | undefined,
): Promise<string[]> {
  const parts = new Set(changes.map(({ s }) => s.slice(0, s.indexOf("."))))
  if (user) parts.delete(await userPart(user))
  if (!parts.size) return []
  const members = await db.sql<{
    user_id: string
  }>`SELECT user_id FROM cms_memberships WHERE tenant_id = ${tenant} ORDER BY user_id`
  const named = await Promise.all(members.map(async ({ user_id }) => ({ user_id, part: await userPart(user_id) })))
  return named.flatMap(({ user_id, part }) => (parts.has(part) ? user_id : []))
}

/** A save that sends what was typed: the body its changes give, `undefined` when it is the stored one, and who else wrote them. */
export async function typedSave(
  db: Database,
  entry: EntryKey,
  { version, body }: StoredBody,
  { doc, changes }: SentTyping,
  user: string | null | undefined,
): Promise<{ body?: MdRoot; write: TypingWrite; others: string[] }> {
  if (!changes.every((change) => isCrdtOp(change) && MEMBER_SITE.test(change.s)))
    throw createError({ status: 400, message: "typing.changes hold something that is no change" })
  const found = await typingOf(db, entry, { version, body }, "reader0")
  if (found?.typing.doc !== doc)
    throw createError({ status: 409, message: `The body of ${label(entry)} was started anew since you opened it` })
  const { document } = found
  const before = document.version
  document.apply(changes)
  if (document.waiting)
    throw createError({ status: 400, message: "typing.changes follow changes this entry does not have" })
  const added = document.since(before)
  const now = bodyOf(document)
  return {
    ...(isSameBody(now, (body ?? EMPTY) as MdRoot) ? {} : { body: now }),
    write: { doc, changes: added },
    others: await writersOf(db, entry.tenant, added, user),
  }
}

/**
 * What a save of `next`, made without the shared document, does with it: the difference as changes of its version, or its end when they do not
 * give `next`.
 */
export async function mergedSave(
  db: Database,
  entry: EntryKey,
  { version, body }: StoredBody,
  next: unknown,
): Promise<TypingWrite> {
  const found = await typingOf(db, entry, { version, body }, `v${version + 1}`)
  if (!found) return {}
  const { document, typing } = found
  const before = document.version
  const wanted = (next ?? EMPTY) as MdRoot
  mergeBody(document, wanted)
  const changes = document.since(before)
  const isKept =
    isSameBody(bodyOf(document), wanted) && entrySize({ changes: JSON.stringify(changes) }) <= ENTRY_MAX_BYTES
  return isKept ? { doc: typing.doc, changes } : {}
}

/** The statements of a write of a body beside that of its entry: they end every other document, and add its changes to the one it read. */
export function typingSteps(
  dialect: Dialect,
  { writeId, ...entry }: EntryKey & { writeId: string },
  { doc, changes = [] }: TypingWrite,
): SqlFragment[] {
  const json = JSON.stringify(changes)
  assertEntryFits({ changes: json })
  const isWritten = (bind: Bind) =>
    `EXISTS (SELECT 1 FROM cms_entries WHERE ${entryAt(bind, entry)} AND write_id = ${bind(writeId)})`
  const other = (bind: Bind) => (doc === undefined ? "" : ` AND doc <> ${bind(doc)}`)
  const end = statement(
    (bind) => `DELETE FROM cms_typing WHERE ${ofEntry(bind, entry)}${other(bind)} AND ${isWritten(bind)}`,
  )
  if (doc === undefined || !changes.length) return [end]
  // Joined with the document, so a write adds no changes to one that was ended after it was read.
  const add = statement(
    (bind) =>
      `INSERT INTO cms_typing (tenant_id, collection, entry_id, version, doc, changes) SELECT e.tenant_id, e.collection, e.id, e.version, ${bindAs(bind, dialect, doc, "text")}, ${bindJson(bind, dialect, changes)} FROM cms_entries e WHERE e.tenant_id = ${bind(entry.tenant)} AND e.collection = ${bind(entry.collection)} AND e.id = ${bind(entry.id)} AND e.write_id = ${bind(writeId)} AND (SELECT held FROM (SELECT COUNT(*) AS held FROM cms_typing t WHERE t.tenant_id = ${bind(entry.tenant)} AND t.collection = ${bind(entry.collection)} AND t.entry_id = ${bind(entry.id)} AND t.doc = ${bind(doc)}) p) > 0`,
  )
  return [end, add]
}

/** The delete of the shared document of an entry that meets `condition`. */
export const dropTyping = (entry: EntryKey, condition: (bind: Bind) => string): SqlFragment =>
  statement(
    (bind) =>
      `DELETE FROM cms_typing WHERE ${ofEntry(bind, entry)} AND EXISTS (SELECT 1 FROM cms_entries WHERE ${condition(bind)})`,
  )
