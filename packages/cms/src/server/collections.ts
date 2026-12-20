import type { CollectionDefinition } from "@hamur/content"
import type { Database } from "@hamur/db"
import { createError, defineCachedFunction, revalidateTag, useLogger } from "hamur/server"
import { formProblem, isForm } from "../form.ts"
import { collectionTag, menusTag, settingsTag } from "./cache-tags.ts"
import { dropReads, purgeNotice } from "./cdn.ts"
import {
  currentSchema,
  DRAFT,
  marksOf,
  orderedSchema,
  pageSchemaProblem,
  schemaProblem,
  WIDGETS,
  type FieldTypes,
  type JsonSchema,
} from "./json-schema.ts"
import { MEDIA_NAME } from "./media-url.ts"
import { bindAs, bindJson, readJson, statement, type Bind, type Dialect } from "./publish.ts"
import { dropRetry, insertRetry, retryId } from "./retries.ts"
import { SINGLETON_ID } from "./singletons.ts"

type CollectionRead = NonNullable<CollectionDefinition["read"]>

/** A collection a site made in the admin, a row of `cms_collections`. */
export interface SiteCollection {
  name: string
  type: "page" | "data"
  singleton: boolean
  schema: JsonSchema
  /** Who reads its published entries; a value this version does not know closes it. */
  read: CollectionRead
  version: number
}

/** `schema` is a word of MySQL's grammar. */
const SCHEMA = { sqlite: '"schema"', postgres: '"schema"', mysql: "`schema`" } as const

/** The JSON of Postgres and MySQL sorts the keys of an object, so a schema names the order of its fields there. */
const bindSchema = (bind: Bind, dialect: Dialect, schema: JsonSchema): string =>
  bindJson(bind, dialect, dialect === "sqlite" ? schema : orderedSchema(schema))

/** The collections `tenant` made in the admin, by name; one whose name `content.config.ts` (`app`) has come to hold is the app's. */
export async function listCollections(
  db: Database,
  tenant: string,
  app: readonly string[] = [],
): Promise<SiteCollection[]> {
  const rows = await db.sql<{
    name: string
    type: SiteCollection["type"]
    singleton: number | string
    read_by: CollectionRead
    definition: unknown
    version: number | string
  }>`${statement(
    (bind, dialect) =>
      `SELECT name, type, singleton, ${SCHEMA[dialect]} AS definition, read_by, version FROM cms_collections WHERE tenant_id = ${bind(tenant)} ORDER BY name`,
  )}`
  return rows
    .filter(({ name }) => !app.includes(name))
    .map(({ name, type, singleton, definition, read_by, version }) => ({
      name,
      type,
      singleton: Number(singleton) === 1,
      schema: currentSchema(readJson(db.dialect, definition) as JsonSchema),
      read: read_by,
      version: Number(version),
    }))
}

/** The collections of a site as the requests of its visitors read them. */
export type CollectionReader = (tenant: string) => Promise<SiteCollection[]>

/**
 * `listCollections` as one cached list per site, tagged `cms:<tenant>:settings`, which every write of a collection revalidates: a name no
 * collection has fills no entry of its own.
 */
export function createCollectionReader(
  database: (tenant: string) => Database,
  app: readonly string[] = [],
): CollectionReader {
  const read = defineCachedFunction(
    async function cmsCollections(tenant: string): Promise<SiteCollection[]> {
      return listCollections(database(tenant), tenant)
    },
    {
      profile: "max",
      swr: false,
      // A list that a version before `read` cached has none, and would open every collection.
      getKey: (tenant) => JSON.stringify([tenant, "read"]),
      tags: (tenant) => [settingsTag(tenant)],
    },
  )
  return async (tenant) => (await read(tenant)).filter(({ name }) => !app.includes(name))
}

const bad = (message: string) => createError({ status: 400, message })

const shown = (value: unknown) => JSON.stringify(value) ?? String(value)

/** The name of a collection as `content.config.ts` takes it. */
const NAME = /^[a-z][A-Za-z0-9]{0,63}$/

export interface CollectionInput {
  type: SiteCollection["type"]
  singleton: boolean
  schema: JsonSchema
  /** Left out, that of the collection as it is, and `"everyone"` for a new one. */
  read?: CollectionRead
}

const KEYS = ["type", "singleton", "schema", "read"]
const READS: readonly unknown[] = ["everyone", "signedIn", "policy"]

/**
 * The fields of a collection write, those of `current` for the ones left out; 400 for a wrong one, 422 for a schema the CMS does not check.
 * A field type `current` has stays, also once no extension gives it, so the rest of the collection can still change; so does a field whose type has another `type` by now, until the field itself changes.
 */
export function collectionInput(
  body: Record<string, unknown>,
  own: string,
  current?: SiteCollection,
  types: FieldTypes = new Map(),
): Required<CollectionInput> {
  const unknown = Object.keys(body).find((key) => key !== own && !KEYS.includes(key))
  if (unknown !== undefined) throw bad(`a collection has no key ${shown(unknown)}`)
  const {
    type = current?.type,
    singleton = current?.singleton ?? false,
    schema = current?.schema,
    read = current?.read ?? "everyone",
  } = body
  if (type !== "page" && type !== "data") throw bad(`type must be "page" or "data" (got ${shown(type)})`)
  if (typeof singleton !== "boolean") throw bad(`singleton must be a boolean (got ${shown(singleton)})`)
  if (body.read !== undefined && !READS.includes(read))
    throw bad(`read must be "everyone", "signedIn" or "policy" (got ${shown(read)})`)
  const known: FieldTypes = new Map([
    ...marksOf(current?.schema)
      .filter((mark) => mark !== "form" && !WIDGETS.includes(mark))
      .map((mark) => [mark, undefined] as const),
    ...types,
  ])
  const problem =
    schemaProblem(schema, known, current?.schema) ??
    (type === "page" ? pageSchemaProblem(schema as JsonSchema) : undefined)
  if (problem !== undefined) throw createError({ status: 422, message: problem })
  const form = isForm(schema)
  if (current && isForm(current.schema) !== form)
    throw createError({
      status: 409,
      message: `${current.name} is ${form ? "a collection of entries and cannot become a form" : "a form and cannot become a collection of entries"}; make a new one`,
    })
  if (form) {
    if (type !== "data" || singleton)
      throw createError({ status: 422, message: 'a form is a collection of the type "data" and no singleton' })
    if (read !== "everyone")
      throw createError({ status: 422, message: "a form holds no entries to read; leave out read" })
    const fieldProblem = formProblem(schema as JsonSchema)
    if (fieldProblem !== undefined) throw createError({ status: 422, message: fieldProblem })
  }
  return { type, singleton, schema: { $schema: DRAFT, ...(schema as JsonSchema) }, read: read as CollectionRead }
}

/** Who writes a collection; `app` is every name of `content.config.ts`. */
export interface CollectionWriter {
  db: Database
  tenant: string
  user: string
  app: readonly string[]
  now?: Date
}

/** The audit row of a write, from the row of the collection that `where` finds; none when it finds none. `read` is who reads it from then on, when that changed. */
const audited = (
  { tenant, user }: CollectionWriter,
  id: string,
  action: string,
  version: string,
  now: Date,
  where: (bind: Bind) => string,
  read?: CollectionRead,
) =>
  statement(
    (bind, dialect) =>
      `INSERT INTO cms_audit (tenant_id, at, id, user_id, action, collection, version${read ? ", detail" : ""}) SELECT tenant_id, ${bindAs(bind, dialect, now, "timestamptz")}, ${bindAs(bind, dialect, id, "text")}, ${bindAs(bind, dialect, user, "text")}, ${bindAs(bind, dialect, action, "text")}, name, ${version}${read ? `, ${bindJson(bind, dialect, { read })}` : ""} FROM cms_collections WHERE tenant_id = ${bind(tenant)} AND ${where(bind)}`,
  )

/** Announces a write; `retry` is the row of `cms_retries` that announces a change of readers again until it worked. */
async function announced(
  { db, tenant }: CollectionWriter,
  name: string,
  { deleted = false, retry }: { deleted?: boolean; retry?: string } = {},
): Promise<void> {
  try {
    if (retry) {
      await dropReads(tenant, name)
      return await dropRetry(db, { tenant, id: retry })
    }
    const tags = [settingsTag(tenant), collectionTag(tenant, name), ...(deleted ? [menusTag(tenant)] : [])]
    await revalidateTag(tags, { mode: "expire" })
  } catch (error) {
    useLogger()
      .child({ name: "cms" })
      .error(
        error,
        `cms: the collection ${name} of ${tenant} was ${deleted ? "deleted" : "saved"} but not announced; cached answers keep the old one${retry ? " until cms:due announces it" : ""}`,
      )
  }
}

/** The 409 of a singleton over entries beside `main`, which no page would show. */
async function refuseOthers({ db, tenant }: CollectionWriter, name: string): Promise<void> {
  const held = (await db.first<{
    entries: number | string
  }>`SELECT count(*) AS entries FROM cms_entries WHERE tenant_id = ${tenant} AND collection = ${name} AND id <> ${SINGLETON_ID}`)!
  const entries = Number(held.entries)
  if (entries > 0)
    throw createError({
      status: 409,
      message: `${name} holds ${entries} ${entries === 1 ? "entry" : "entries"} beside ${name}/${SINGLETON_ID}; a singleton holds ${name}/${SINGLETON_ID} alone`,
    })
}

/**
 * A new collection of the site at version 1, or after the last version of one deleted under its name, so an editor still open on that one
 * never writes this one; 409 for a name of the app or one the site has.
 */
export async function createCollection(
  writer: CollectionWriter,
  name: unknown,
  { type, singleton, schema, read = "everyone" }: CollectionInput,
): Promise<{ name: string; version: number }> {
  const { db, tenant, app, now = new Date() } = writer
  if (typeof name !== "string" || !NAME.test(name))
    throw bad(`name must start with a small letter and hold at most 64 letters and digits (got ${shown(name)})`)
  if (name === MEDIA_NAME)
    throw createError({ status: 409, message: "media is the address of the media library; choose another name" })
  if (app.includes(name))
    throw createError({ status: 409, message: `${name} is a collection of the app; choose another name` })
  if (singleton) await refuseOthers(writer, name)
  const insert = statement(
    (bind, dialect) =>
      `INSERT INTO cms_collections (tenant_id, name, type, singleton, ${SCHEMA[dialect]}, read_by, version, created_at, updated_at) VALUES (${bind(tenant)}, ${bind(name)}, ${bind(type)}, ${singleton ? 1 : 0}, ${bindSchema(bind, dialect, schema)}, ${bind(read)}, (SELECT COALESCE(MAX(version), 0) + 1 FROM cms_audit WHERE tenant_id = ${bind(tenant)} AND collection = ${bind(name)} AND entry_id IS NULL), ${bind(now)}, ${bind(now)})`,
  )
  const id = crypto.randomUUID()
  try {
    await db.batch([
      db.run`${insert}`,
      db.run`${audited(writer, id, "create", "version", now, (bind) => `name = ${bind(name)}`, read === "everyone" ? undefined : read)}`,
    ])
  } catch (error) {
    const taken = await db.first`SELECT name FROM cms_collections WHERE tenant_id = ${tenant} AND name = ${name}`
    throw taken ? createError({ status: 409, message: `the collection ${shown(name)} exists already` }) : error
  }
  const made = await db.first<{
    version: number | string
  }>`SELECT version FROM cms_audit WHERE tenant_id = ${tenant} AND id = ${id}`
  await announced(writer, name)
  return { name, version: Number(made!.version) }
}

async function storedVersion({ db, tenant }: CollectionWriter, name: string): Promise<number | undefined> {
  const row = await db.first<{
    version: number | string
  }>`SELECT version FROM cms_collections WHERE tenant_id = ${tenant} AND name = ${name}`
  return row && Number(row.version)
}

const noCollection = (name: string) =>
  createError({ status: 404, message: `no collection ${shown(name)} on this site` })

const changed = (from: number, now: number) =>
  createError({
    status: 409,
    message: `This collection changed since you opened it (version ${from}, now ${now}). Reload to see the changes.`,
  })

const unblocked = (name: string) =>
  createError({
    status: 409,
    message: `the last entry that kept the collection ${shown(name)} from changing is gone now; try again`,
  })

async function holdsEntries({ db, tenant }: CollectionWriter, name: string) {
  const held = (await db.first<{
    entries: number | string
    trashed: number | string
  }>`SELECT count(*) AS entries, count(trashed_at) AS trashed FROM cms_entries WHERE tenant_id = ${tenant} AND collection = ${name}`)!
  const [entries, trashed] = [Number(held.entries), Number(held.trashed)]
  if (entries === 0) {
    const sent = (await db.first<{
      messages: number | string
    }>`SELECT count(*) AS messages FROM cms_submissions WHERE tenant_id = ${tenant} AND form = ${name}`)!
    const messages = Number(sent.messages)
    if (messages === 0) return unblocked(name)
    return createError({
      status: 409,
      message: `the form ${shown(name)} holds ${messages} ${messages === 1 ? "message" : "messages"}; delete every message first`,
    })
  }
  return createError({
    status: 409,
    message: `the collection ${shown(name)} holds ${entries} ${entries === 1 ? "entry" : "entries"}${trashed ? ` (${trashed} in the trash)` : ""}; delete every entry for good first`,
  })
}

/**
 * One change of the collection `name` at `version`, where `allowed` holds, with its audit row at `to`; whether it was made. The batch locks
 * the collection's row before it reads the entries, which the insert of an entry locks too, so a create at the same moment is seen here or
 * sees this change, and a second write at `version` finds the row moved on. The audit row is the one decision: the change is made only
 * with it, whatever a delete of an entry for good, which takes no lock here, removes in between.
 */
async function changeCollection(
  writer: CollectionWriter,
  name: string,
  version: number,
  change: {
    action: string
    to: string
    allowed(bind: Bind): string
    write(bind: Bind, dialect: Dialect, now: Date): string
    /** Who reads it from then on, when that changes, and the `id` of the row of `cms_retries` the change leaves until it is announced. */
    reader?: { read: CollectionRead; retry: string } | undefined
  },
): Promise<boolean> {
  const { db, tenant, now = new Date() } = writer
  const at = (bind: Bind) => `name = ${bind(name)} AND version = ${bind(version)}`
  const id = crypto.randomUUID()
  const made = (bind: Bind) => `EXISTS (SELECT 1 FROM cms_audit WHERE tenant_id = ${bind(tenant)} AND id = ${bind(id)})`
  const { reader } = change
  const lock = statement(
    (bind) => `UPDATE cms_collections SET version = version WHERE tenant_id = ${bind(tenant)} AND ${at(bind)}`,
  )
  const write = statement(
    (bind, dialect) =>
      `${change.write(bind, dialect, now)} WHERE tenant_id = ${bind(tenant)} AND ${at(bind)} AND ${made(bind)}`,
  )
  const [, , written] = await db.batch([
    db.run`${lock}`,
    db.run`${audited(writer, id, change.action, change.to, now, (bind) => `${at(bind)} AND ${change.allowed(bind)}`, reader?.read)}`,
    db.run`${write}`,
    ...(reader
      ? [db.run`${insertRetry({ tenant, id: reader.retry }, "collection", JSON.stringify({ collection: name }), made)}`]
      : []),
  ])
  return written.changes > 0
}

/**
 * A save of a collection at the version the editor opened. Its entries stay as they are: the next save of each is checked by the new schema.
 * `notice` says that the copies of a CDN could not be purged of a collection whose readers changed.
 */
export async function updateCollection(
  writer: CollectionWriter,
  { name, read: before }: SiteCollection,
  version: number,
  { type, singleton, schema, read = before }: CollectionInput,
): Promise<{ name: string; version: number; notice?: string }> {
  const { tenant } = writer
  const retry = read === before ? undefined : await retryId("collection", name, String(version))
  const saved = await changeCollection(writer, name, version, {
    action: "update",
    to: "version + 1",
    allowed: (bind) =>
      singleton
        ? `(singleton = 1 OR NOT EXISTS (SELECT 1 FROM cms_entries WHERE tenant_id = ${bind(tenant)} AND collection = ${bind(name)} AND id <> ${bind(SINGLETON_ID)}))`
        : "1 = 1",
    write: (bind, dialect, now) =>
      `UPDATE cms_collections SET type = ${bind(type)}, singleton = ${singleton ? 1 : 0}, ${SCHEMA[dialect]} = ${bindSchema(bind, dialect, schema)}, read_by = ${bind(read)}, version = version + 1, updated_at = ${bind(now)}`,
    reader: retry === undefined ? undefined : { read, retry },
  })
  if (!saved) {
    const stored = await storedVersion(writer, name)
    if (stored === undefined) throw noCollection(name)
    if (stored !== version) throw changed(version, stored)
    await refuseOthers(writer, name)
    throw unblocked(name)
  }
  await announced(writer, name, retry === undefined ? {} : { retry })
  const notice = retry === undefined ? undefined : purgeNotice()
  return { name, version: version + 1, ...(notice === undefined ? {} : { notice }) }
}

/** Deletes a collection of the site that has no entry, the trash included, and no message when it is a form, at the version the editor opened; 409 with their count for one that has. */
export async function deleteCollection(
  writer: CollectionWriter,
  name: string,
  version: number,
): Promise<{ name: string }> {
  const { tenant } = writer
  const deleted = await changeCollection(writer, name, version, {
    action: "delete",
    to: "version",
    allowed: (bind) =>
      `NOT EXISTS (SELECT 1 FROM cms_entries WHERE tenant_id = ${bind(tenant)} AND collection = ${bind(name)}) AND NOT EXISTS (SELECT 1 FROM cms_submissions WHERE tenant_id = ${bind(tenant)} AND form = ${bind(name)})`,
    write: () => "DELETE FROM cms_collections",
  })
  if (!deleted) {
    const stored = await storedVersion(writer, name)
    throw stored === undefined
      ? noCollection(name)
      : stored !== version
        ? changed(version, stored)
        : await holdsEntries(writer, name)
  }
  await announced(writer, name, { deleted: true })
  return { name }
}
