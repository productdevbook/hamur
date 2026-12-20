import type { Database } from "@hamur/db"
import type { MdRoot } from "hamur/markdown"
import { CrdtDocument, isCrdtOp, type CrdtOp } from "hamur/markdown/internal"
import { createError, type SqlFragment } from "hamur/server"
import { derivedCode, sha256Hex, timingSafeEqual } from "hamur/server/internal"
import { documentProblem, NODES_MAX, placeText } from "../body.ts"
import { bodyOf, bodySize, bodyView, documentFrom, isSameBody, mergeBody, nodesOf } from "../shared-body.ts"
import {
  bothLoads,
  DOCUMENT_MAX,
  isOver,
  memberSite,
  MESSAGE_MAX,
  NO_ROOM,
  TYPING_FORM,
  type SealedChanges,
} from "../typing-format.ts"
import { assertEntryFits, ENTRY_MAX_BYTES, entrySize, entryTooLarge } from "./entry-size.ts"
import { bindAs, bindJson, changed, entryVersion, readJson, statement, type Bind, type Dialect } from "./publish.ts"
import { sharedOf } from "./shared.ts"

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
  form: typeof TYPING_FORM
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
  /** Whether every row has the form this code reads. */
  isRead: boolean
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

/** A document whose changes are longer than this, or half of what it has room for, starts anew when its entry is opened by one member alone. */
export const TYPING_MAX = 1_000_000
/** The longest changes a document is read with at each save. */
const STORED_MAX = 8 * TYPING_MAX

const EMPTY: MdRoot = ["root", {}]
const label = ({ collection, id }: EntryKey) => `${collection}/${id}`

const userPart = async (user: string) => (await sha256Hex(user)).slice(0, 16)

/** What the sites of a tab start with: another text for each user, so no member writes as another. */
export const senderOf = async (user: string, tab: string): Promise<string> => `${await userPart(user)}.${tab}`

/** Whether every one of `changes` is of a site of the tab `sender`. */
export const isSentBy = (sender: string, changes: unknown): boolean =>
  Array.isArray(changes) &&
  changes.every((change: unknown) => {
    const site = typeof change === "object" && change !== null ? (change as { s?: unknown }).s : undefined
    return typeof site === "string" && memberSite(site)?.tab === sender
  })

const encoder = new TextEncoder()

/** What only this server can say of changes the tab `from` sent for the document `doc`; `undefined` for an app without a key. */
async function sealOf({ tenant, collection, id }: EntryKey, doc: unknown, from: string, changes: unknown) {
  const code = await derivedCode("hamur-cms-typing").catch(() => undefined)
  if (code === undefined) return undefined
  const key = await crypto.subtle.importKey("raw", encoder.encode(code), { name: "HMAC", hash: "SHA-256" }, false, [
    "sign",
  ])
  const text = encoder.encode(JSON.stringify([tenant, collection, id, doc, from, changes]))
  const mac = new Uint8Array(await crypto.subtle.sign("HMAC", key, text))
  return Array.from(mac, (byte) => byte.toString(16).padStart(2, "0")).join("")
}

/**
 * A message of the tab `sender` as it goes to the others, with the seal of its changes. Changes it passes on of another tab stay in it only with
 * the seal they came with, so nobody writes in the name of one who left.
 */
export async function checkedMessage(
  entry: EntryKey,
  sender: string,
  message: Record<string, unknown>,
): Promise<{ message: Record<string, unknown>; seal?: string }> {
  const { form, doc, changes, relayed, ...rest } = message
  if (form !== TYPING_FORM) throw otherForm("message", form)
  if (changes !== undefined && !isSentBy(sender, changes))
    throw createError({ status: 400, message: "message.changes hold changes of another tab" })
  const passed: SealedChanges[] = []
  for (const one of Array.isArray(relayed) ? relayed : []) {
    const { from, changes: own, seal } = (one ?? {}) as Partial<SealedChanges>
    if (typeof from !== "string" || typeof seal !== "string" || !isSentBy(from, own)) continue
    const known = await sealOf(entry, doc, from, own)
    if (known !== undefined && timingSafeEqual(known, seal)) passed.push({ from, changes: own!, seal })
  }
  const load = new CrdtDocument("reader0").loadOf([
    ...((changes as unknown[] | undefined) ?? []),
    ...passed.flatMap((one) => one.changes),
  ])
  if (isOver(load, MESSAGE_MAX))
    throw createError({
      status: 413,
      message: `message holds too many changes: at most ${MESSAGE_MAX.steps} steps and ${MESSAGE_MAX.blocks} blocks`,
    })
  const seal = changes === undefined ? undefined : await sealOf(entry, doc, sender, changes)
  return {
    message: {
      ...rest,
      form,
      doc,
      ...(changes === undefined ? {} : { changes }),
      ...(passed.length ? { relayed: passed } : {}),
    },
    ...(seal === undefined ? {} : { seal }),
  }
}

/** The refusal of what a page of another version of the admin sends. */
export const otherForm = (name: string, form: unknown) =>
  createError({
    status: 409,
    message: `${name}.form must be ${TYPING_FORM} (got ${JSON.stringify(form)}). Copy what is not saved and reload the page`,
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
    form: number | string
  }>`SELECT version, doc, changes, form FROM cms_typing WHERE tenant_id = ${tenant} AND collection = ${collection} AND entry_id = ${id} ORDER BY version`
  const doc = rows.at(-1)?.doc
  if (doc === undefined) return undefined
  return {
    doc,
    isRead: rows.every((row) => row.doc !== doc || Number(row.form) === TYPING_FORM),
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
 * The shared document `typing`, read from the rows of an entry at `version` with the body `body`; none when it says something else, as after a
 * deploy that changed the file of the entry.
 */
async function typingOf(
  db: Database,
  entry: EntryKey,
  { version, body }: StoredBody,
  site: string,
  typing: Typing | undefined,
): Promise<{ typing: Typing; document: CrdtDocument } | undefined> {
  if (!typing) return undefined
  // Another save came between the read of the entry and that of its rows.
  if (typing.rows.at(-1)!.version > version) {
    const at = await entryVersion(db, entry.tenant, entry.collection, entry.id)
    if (at !== version) throw changed(version, at)
  }
  if (!typing.isRead) return undefined
  const now = (body ?? EMPTY) as MdRoot
  if (documentProblem(typing.rows[0]!.changes, []) || documentProblem(now, [])) return undefined
  const document = documentOf(typing, site)
  const isSame =
    isSameBody(bodyOf(document), now) ||
    (typing.rows.length === 1 && isSameBody(typing.rows[0]!.changes as MdRoot, now))
  return isSame ? { typing, document } : undefined
}

/** The statements that make `body` the first row of a new document, in place of `old`, while the entry is at `version`. */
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
        String(TYPING_FORM),
      ]
      const conflict =
        dialect === "mysql" ? "ON DUPLICATE KEY UPDATE cms_typing.doc = cms_typing.doc" : "ON CONFLICT DO NOTHING"
      return `INSERT INTO cms_typing (tenant_id, collection, entry_id, version, doc, changes, form) SELECT ${values.join(", ")} WHERE ${stands(bind)} ${conflict}`
    }),
  ]
}

const lengthOf = ({ rows }: Typing) =>
  rows.slice(1).reduce((length, { changes }) => length + JSON.stringify(changes).length, 0)
const isLong = ({ typing, document: { load } }: { typing: Typing; document: CrdtDocument }) =>
  lengthOf(typing) > TYPING_MAX || isOver(bothLoads(load, load), DOCUMENT_MAX)

/**
 * The shared document of an entry at `version`, whose stored body starts it when there is none; of two that ask at once both read the one that
 * was written first. One that grew long starts anew when `isAlone` says nobody else has the entry open, but never under a tab that has it,
 * which is the one that sends its name as `sent`: what is typed there and not stored would be in no document.
 */
export async function openTyping(
  db: Database,
  entry: EntryKey,
  { version, body }: StoredBody,
  isAlone: () => Promise<boolean>,
  sent?: string,
): Promise<Typing> {
  const problem = body === null || body === undefined ? undefined : documentProblem(body, ["body"])
  if (problem)
    throw createError({ status: 422, message: `${label(entry)}: ${placeText(problem.path)}: ${problem.message}` })
  const read = await readTyping(db, entry)
  const found = await typingOf(db, entry, { version, body }, "reader0", read)
  if (found && (sent === found.typing.doc || !isLong(found) || !(await isAlone()))) return found.typing
  // A save that is under way would otherwise commit after the version was read and leave a document of the body before it.
  const lock = statement((bind) => `SELECT id FROM cms_entries WHERE ${entryAt(bind, entry)} FOR UPDATE`)
  const steps = startOf(entry, version, (body ?? EMPTY) as MdRoot, read?.doc).map((step) => db.run`${step}`)
  await db.batch(db.dialect === "sqlite" ? steps : [db.run`${lock}`, ...steps])
  const made = await typingOf(db, entry, { version, body }, "reader0", await readTyping(db, entry))
  if (made) return made.typing
  throw changed(version, await entryVersion(db, entry.tenant, entry.collection, entry.id))
}

/** The rows `typing` has after `after`, all of them for another document than `doc`. */
export const rowsAfter = ({ doc, rows }: Pick<Typing, "doc" | "rows">, sent?: string, after?: number): TypingRow[] =>
  sent === doc && after !== undefined ? rows.filter(({ version }) => version > after) : rows

/** The site of the next change of the tab `sender`, one that no stored change is of. */
export function freeSite({ rows }: Pick<Typing, "rows">, sender: string): string {
  let next = 0
  for (const { changes } of rows.slice(1))
    for (const { s } of changes as CrdtOp[]) {
      const site = memberSite(s)
      if (site?.tab === sender) next = Math.max(next, site.number + 1)
    }
  return `${sender}.${next}`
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
  const members = await sharedOf(db).sql<{
    user_id: string
  }>`SELECT user_id FROM cms_memberships WHERE tenant_id = ${tenant} ORDER BY user_id`
  const named = await Promise.all(members.map(async ({ user_id }) => ({ user_id, part: await userPart(user_id) })))
  return named.flatMap(({ user_id, part }) => (parts.has(part) ? user_id : []))
}

/** The bodies the saves made without the document gave it, the one it started with first. */
function* savedBodies({ rows: [first, ...rest] }: Typing): Generator<MdRoot> {
  const document = new CrdtDocument("reader0")
  yield first!.changes as MdRoot
  document.apply(documentFrom(first!.changes as MdRoot))
  for (const { changes } of rest) {
    document.apply(changes as CrdtOp[])
    if ((changes as CrdtOp[]).some(({ s }) => !memberSite(s))) yield bodyOf(document)
  }
}

/**
 * A save that sends what was typed: the body its changes give, `undefined` when it is the stored one, and who else wrote them. `earlier` gives the
 * bodies the document had from a save of a whole body, whose blocks an undo may bring back.
 */
export async function typedSave(
  db: Database,
  entry: EntryKey,
  { version, body }: StoredBody,
  { doc, changes }: SentTyping,
  user: string | null | undefined,
): Promise<{ body?: MdRoot; write: TypingWrite; others: string[]; earlier: () => MdRoot[] }> {
  if (!changes.every((change) => isCrdtOp(change) && memberSite(change.s)))
    throw createError({ status: 400, message: "typing.changes hold something that is no change" })
  const found = await typingOf(db, entry, { version, body }, "reader0", await readTyping(db, entry))
  if (found?.typing.doc !== doc)
    throw createError({ status: 409, message: `The body of ${label(entry)} was started anew since you opened it` })
  const { document, typing } = found
  const before = document.version
  const isFull =
    isOver(bothLoads(document.load, document.loadOf(changes)), DOCUMENT_MAX) ||
    lengthOf(typing) + JSON.stringify(changes).length > STORED_MAX
  if (isFull) throw createError({ status: 413, message: NO_ROOM })
  document.apply(changes)
  if (document.waiting)
    throw createError({ status: 400, message: "typing.changes follow changes this entry does not have" })
  const added = document.since(before)
  const view = bodyView(document)
  if (view.isOver)
    throw createError({ status: 413, message: `The tables of ${label(entry)} would have more than ${NODES_MAX} cells` })
  const now = nodesOf(view)[0] as MdRoot
  const size = bodySize(now)
  if (size > ENTRY_MAX_BYTES) throw entryTooLarge(size)
  return {
    ...(isSameBody(now, (body ?? EMPTY) as MdRoot) ? {} : { body: now }),
    write: { doc, changes: added },
    others: await writersOf(db, entry.tenant, added, user),
    earlier: () => [...savedBodies(typing)],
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
  const found = await typingOf(db, entry, { version, body }, `v${version + 1}`, await readTyping(db, entry))
  if (!found) return {}
  const { document, typing } = found
  const before = document.version
  const wanted = (next ?? EMPTY) as MdRoot
  mergeBody(document, wanted)
  const changes = document.since(before)
  const isKept =
    !isOver(document.load, DOCUMENT_MAX) &&
    lengthOf(typing) + JSON.stringify(changes).length <= STORED_MAX &&
    isSameBody(bodyOf(document), wanted) &&
    entrySize({ changes: JSON.stringify(changes) }) <= ENTRY_MAX_BYTES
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
      `INSERT INTO cms_typing (tenant_id, collection, entry_id, version, doc, changes, form) SELECT e.tenant_id, e.collection, e.id, e.version, ${bindAs(bind, dialect, doc, "text")}, ${bindJson(bind, dialect, changes)}, ${TYPING_FORM} FROM cms_entries e WHERE e.tenant_id = ${bind(entry.tenant)} AND e.collection = ${bind(entry.collection)} AND e.id = ${bind(entry.id)} AND e.write_id = ${bind(writeId)} AND (SELECT held FROM (SELECT COUNT(*) AS held FROM cms_typing t WHERE t.tenant_id = ${bind(entry.tenant)} AND t.collection = ${bind(entry.collection)} AND t.entry_id = ${bind(entry.id)} AND t.doc = ${bind(doc)}) p) > 0`,
  )
  return [end, add]
}

/** The delete of the shared document of an entry that meets `condition`. */
export const dropTyping = (entry: EntryKey, condition: (bind: Bind) => string): SqlFragment =>
  statement(
    (bind) =>
      `DELETE FROM cms_typing WHERE ${ofEntry(bind, entry)} AND EXISTS (SELECT 1 FROM cms_entries WHERE ${condition(bind)})`,
  )
