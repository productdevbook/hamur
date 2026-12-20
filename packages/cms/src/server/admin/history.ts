import type { Database } from "@hamur/db"
import { createError, type CursorPage } from "hamur/server"
import { differencesOf, mediaNamed, withMediaNames, type Difference, type EntryContent } from "../differences.ts"
import type { EntryEdit } from "../publish.ts"
import {
  fileContent,
  listRevisions,
  mediaNames,
  readRevision,
  type RevisedEntry,
  type StoredRevision,
} from "../revisions.ts"
import type { AdminEntry } from "./entries.ts"
import { knownUsers } from "./invites.ts"
import type { AdminDeps } from "./types.ts"

interface RevisionUser {
  id: string
  name?: string
}

/** A version of an entry in the list of its revisions. */
export interface AdminRevision extends Omit<StoredRevision, "author" | "with"> {
  /** Who wrote it, with the name the file of `cms.users` gives; `null` for a task. */
  author: RevisionUser | null
  /** The other members whose changes of the body it stores. */
  with?: RevisionUser[]
}

/** What `GET c/<collection>/<id>/differences` answers. */
export interface EntryDifferences {
  /** A version, or the file the entry comes from. */
  from: number | "file"
  to: number
  items: Difference[]
}

const bad = (message: string) => createError({ status: 400, message })

/** One page of the revisions of an entry with the names of who wrote them. */
export async function entryRevisions(
  deps: AdminDeps,
  entry: RevisedEntry,
  cursor: string,
): Promise<CursorPage<AdminRevision>> {
  const { items, nextCursor } = await listRevisions(deps.db(), entry, cursor)
  const users = new Set(
    items.flatMap(({ author, with: others = [] }) => [...(author === null ? [] : [author]), ...others]),
  )
  const known = await knownUsers(deps, [...users])
  const userOf = (id: string): RevisionUser => {
    const name = known.get(id)?.name
    return { id, ...(name === undefined ? {} : { name }) }
  }
  return {
    items: items.map(({ author, with: others, ...revision }) => ({
      ...revision,
      author: author === null ? null : userOf(author),
      ...(others ? { with: others.map(userOf) } : {}),
    })),
    nextCursor,
  }
}

async function revisionAt(db: Database, entry: RevisedEntry, version: number): Promise<EntryContent> {
  const found = await readRevision(db, entry, version)
  if (!found) throw createError({ status: 404, message: `${entry.collection}/${entry.id} has no revision ${version}` })
  return found
}

const isVersion = (value: unknown): value is number => Number.isSafeInteger(value) && Number(value) > 0

function versionIn(params: URLSearchParams, name: "from" | "to"): number {
  const sent = params.get(name)
  const version = sent === null || sent === "" ? undefined : Number(sent)
  if (!isVersion(version))
    throw bad(
      `${name} must be the version of a revision${name === "from" ? ', or "file"' : ""} (got ${JSON.stringify(sent)})`,
    )
  return version
}

/** What changed from the version `from`, or the file of the entry, to the version `to`, by default the entry as it is. */
export async function entryDifferences(
  deps: AdminDeps,
  entry: RevisedEntry,
  now: Pick<AdminEntry, "entry" | "version">,
  form: unknown,
  params: URLSearchParams,
): Promise<EntryDifferences> {
  const db = deps.db()
  const isFile = params.get("from") === "file"
  const from = isFile ? "file" : versionIn(params, "from")
  const to = params.has("to") ? versionIn(params, "to") : now.version
  if (isFile && !entry.file)
    throw createError({ status: 409, message: `${entry.collection}/${entry.id} is not from a file` })
  const [before, after] = await Promise.all([
    from === "file" ? fileContent(entry.file!) : revisionAt(db, entry, from),
    to === now.version ? now.entry : revisionAt(db, entry, to),
  ])
  const blocks = deps.blocks?.list ?? []
  const found = differencesOf(before, after, {
    data: form,
    block: (tag) => blocks.find(({ name }) => name === tag)?.schema,
  })
  const names = await mediaNames(db, entry.tenant, mediaNamed(found))
  return {
    from,
    to,
    items: withMediaNames(found, (id) => names.get(id) ?? "a file that is no longer in the library"),
  }
}

/** The save that gives an entry the content of its version `revision`. */
export async function revisionEdit(
  db: Database,
  entry: RevisedEntry,
  revision: unknown,
): Promise<Omit<EntryEdit, "version" | "data"> & { data: Record<string, unknown> }> {
  if (!isVersion(revision))
    throw bad(`revision must be the version of a revision, an integer (got ${JSON.stringify(revision) ?? "undefined"})`)
  const { path, data, body } = await revisionAt(db, entry, revision)
  return { path, data, body, revision }
}
