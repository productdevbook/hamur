import type { Database } from "@hamur/db"
import { createError, defineCachedFunction, revalidateTag, useLogger } from "hamur/server"
import { collectionTag, menusTag, settingsTag } from "./cache-tags.ts"
import { DRAFT, schemaProblem, type JsonSchema } from "./json-schema.ts"
import { bindAs, bindJson, readJson, statement, type Bind } from "./publish.ts"
import { SINGLETON_ID } from "./singletons.ts"

/** A collection a site made in the admin, a row of `cms_collections`. */
export interface SiteCollection {
  name: string
  type: "page" | "data"
  singleton: boolean
  schema: JsonSchema
  version: number
}

/** `schema` is a word of MySQL's grammar. */
const SCHEMA = { sqlite: '"schema"', postgres: '"schema"', mysql: "`schema`" } as const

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
    definition: unknown
    version: number | string
  }>`${statement(
    (bind, dialect) =>
      `SELECT name, type, singleton, ${SCHEMA[dialect]} AS definition, version FROM cms_collections WHERE tenant_id = ${bind(tenant)} ORDER BY name`,
  )}`
  return rows
    .filter(({ name }) => !app.includes(name))
    .map(({ name, type, singleton, definition, version }) => ({
      name,
      type,
      singleton: Number(singleton) === 1,
      schema: readJson(db.dialect, definition) as JsonSchema,
      version: Number(version),
    }))
}

/** The collections of a site as the requests of its visitors read them. */
export type CollectionReader = (tenant: string) => Promise<SiteCollection[]>

/**
 * `listCollections` as one cached list per site, tagged `cms:<tenant>:settings`, which every write of a collection revalidates: a name no
 * collection has fills no entry of its own.
 */
export function createCollectionReader(database: () => Database, app: readonly string[] = []): CollectionReader {
  const read = defineCachedFunction(
    async function cmsCollections(tenant: string): Promise<SiteCollection[]> {
      return listCollections(database(), tenant)
    },
    {
      profile: "max",
      swr: false,
      getKey: (tenant) => tenant,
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
}

const KEYS = ["type", "singleton", "schema"]

/** The fields of a collection write, those of `current` for the ones left out; 400 for a wrong one, 422 for a schema the CMS does not check. */
export function collectionInput(body: Record<string, unknown>, own: string, current?: SiteCollection): CollectionInput {
  const unknown = Object.keys(body).find((key) => key !== own && !KEYS.includes(key))
  if (unknown !== undefined) throw bad(`a collection has no key ${shown(unknown)}`)
  const { type = current?.type, singleton = current?.singleton ?? false, schema = current?.schema } = body
  if (type !== "page" && type !== "data") throw bad(`type must be "page" or "data" (got ${shown(type)})`)
  if (typeof singleton !== "boolean") throw bad(`singleton must be a boolean (got ${shown(singleton)})`)
  const problem = schemaProblem(schema)
  if (problem !== undefined) throw createError({ status: 422, message: problem })
  return { type, singleton, schema: { $schema: DRAFT, ...(schema as JsonSchema) } }
}

/** Who writes a collection; `app` is every name of `content.config.ts`. */
export interface CollectionWriter {
  db: Database
  tenant: string
  user: string
  app: readonly string[]
  now?: Date
}

/** The audit row of the write that left the collection at `version`; none when it changed no row. */
const audited = ({ db, tenant, user }: CollectionWriter, name: string, action: string, version: number, now: Date) =>
  db.run`${statement(
    (bind, dialect) =>
      `INSERT INTO cms_audit (tenant_id, at, id, user_id, action, collection, version) SELECT tenant_id, ${bindAs(bind, dialect, now, "timestamptz")}, ${bindAs(bind, dialect, crypto.randomUUID(), "text")}, ${bindAs(bind, dialect, user, "text")}, ${bindAs(bind, dialect, action, "text")}, name, version FROM cms_collections WHERE tenant_id = ${bind(tenant)} AND name = ${bind(name)} AND version = ${bind(version)} AND updated_at = ${bind(now)}`,
  )}`

async function announced({ tenant }: CollectionWriter, name: string, deleted = false): Promise<void> {
  try {
    const tags = [settingsTag(tenant), collectionTag(tenant, name), ...(deleted ? [menusTag(tenant)] : [])]
    await revalidateTag(tags, { mode: "expire" })
  } catch (error) {
    useLogger()
      .child({ name: "cms" })
      .error(
        error,
        `cms: the collection ${name} of ${tenant} was ${deleted ? "deleted" : "saved"} but not announced; cached answers keep the old one`,
      )
  }
}

/** The 409 of a singleton over entries beside `main`, which no page would show. */
async function refuseOthers({ db, tenant }: CollectionWriter, name: string): Promise<void> {
  const other = await db.first<{
    id: string
  }>`SELECT id FROM cms_entries WHERE tenant_id = ${tenant} AND collection = ${name} AND id <> ${SINGLETON_ID}`
  if (other)
    throw createError({
      status: 409,
      message: `${name} holds the entry ${name}/${other.id}; a singleton holds ${name}/${SINGLETON_ID} alone`,
    })
}

/** A new collection of the site at version 1; 409 for a name of the app or one the site has. */
export async function createCollection(
  writer: CollectionWriter,
  name: unknown,
  { type, singleton, schema }: CollectionInput,
): Promise<{ name: string; version: number }> {
  const { db, tenant, app, now = new Date() } = writer
  if (typeof name !== "string" || !NAME.test(name))
    throw bad(`name must start with a small letter and hold at most 64 letters and digits (got ${shown(name)})`)
  if (app.includes(name))
    throw createError({ status: 409, message: `${name} is a collection of the app; choose another name` })
  if (singleton) await refuseOthers(writer, name)
  const insert = statement(
    (bind, dialect) =>
      `INSERT INTO cms_collections (tenant_id, name, type, singleton, ${SCHEMA[dialect]}, version, created_at, updated_at) VALUES (${bind(tenant)}, ${bind(name)}, ${bind(type)}, ${singleton ? 1 : 0}, ${bindJson(bind, dialect, schema)}, 1, ${bind(now)}, ${bind(now)})`,
  )
  try {
    await db.batch([db.run`${insert}`, audited(writer, name, "create", 1, now)])
  } catch (error) {
    const taken = await db.first`SELECT name FROM cms_collections WHERE tenant_id = ${tenant} AND name = ${name}`
    throw taken ? createError({ status: 409, message: `the collection ${shown(name)} exists already` }) : error
  }
  await announced(writer, name)
  return { name, version: 1 }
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

async function holdsEntries({ db, tenant }: CollectionWriter, name: string) {
  const held = (await db.first<{
    entries: number | string
    trashed: number | string
  }>`SELECT count(*) AS entries, count(trashed_at) AS trashed FROM cms_entries WHERE tenant_id = ${tenant} AND collection = ${name}`)!
  const [entries, trashed] = [Number(held.entries), Number(held.trashed)]
  return createError({
    status: 409,
    message: `the collection ${shown(name)} holds ${entries} ${entries === 1 ? "entry" : "entries"}${trashed ? ` (${trashed} in the trash)` : ""}; delete every entry for good first`,
  })
}

/** A save of a collection at the version the editor opened. Its entries stay as they are: the next save of each is checked by the new schema. */
export async function updateCollection(
  writer: CollectionWriter,
  current: SiteCollection,
  version: number,
  { type, singleton, schema }: CollectionInput,
): Promise<{ name: string; version: number }> {
  const { db, tenant, now = new Date() } = writer
  const { name } = current
  if (singleton && !current.singleton) await refuseOthers(writer, name)
  const update = statement(
    (bind, dialect) =>
      `UPDATE cms_collections SET type = ${bind(type)}, singleton = ${singleton ? 1 : 0}, ${SCHEMA[dialect]} = ${bindJson(bind, dialect, schema)}, version = version + 1, updated_at = ${bind(now)} WHERE tenant_id = ${bind(tenant)} AND name = ${bind(name)} AND version = ${bind(version)}`,
  )
  const [written] = await db.batch([db.run`${update}`, audited(writer, name, "update", version + 1, now)])
  if (written.changes === 0) {
    const now = await storedVersion(writer, name)
    throw now === undefined ? noCollection(name) : changed(version, now)
  }
  await announced(writer, name)
  return { name, version: version + 1 }
}

/**
 * Deletes a collection of the site that has no entry, the trash included, at the version the editor opened; 409 with their count for one
 * that has. The batch locks the collection's row before it looks for entries, which the insert of an entry locks too, so a create at the
 * same moment is counted here or finds no collection.
 */
export async function deleteCollection(
  writer: CollectionWriter,
  name: string,
  version: number,
): Promise<{ name: string }> {
  const { db, tenant, user, now = new Date() } = writer
  const at = (bind: Bind) => `tenant_id = ${bind(tenant)} AND name = ${bind(name)} AND version = ${bind(version)}`
  const empty = (bind: Bind) =>
    `NOT EXISTS (SELECT 1 FROM cms_entries WHERE tenant_id = ${bind(tenant)} AND collection = ${bind(name)})`
  const [, , deleted] = await db.batch([
    db.run`${statement((bind) => `UPDATE cms_collections SET version = version WHERE ${at(bind)}`)}`,
    db.run`${statement(
      (bind, dialect) =>
        `INSERT INTO cms_audit (tenant_id, at, id, user_id, action, collection, version) SELECT tenant_id, ${bindAs(bind, dialect, now, "timestamptz")}, ${bindAs(bind, dialect, crypto.randomUUID(), "text")}, ${bindAs(bind, dialect, user, "text")}, 'delete', name, version FROM cms_collections WHERE ${at(bind)} AND ${empty(bind)}`,
    )}`,
    db.run`${statement((bind) => `DELETE FROM cms_collections WHERE ${at(bind)} AND ${empty(bind)}`)}`,
  ])
  if (deleted.changes === 0) {
    const stored = await storedVersion(writer, name)
    throw stored === undefined
      ? noCollection(name)
      : stored !== version
        ? changed(version, stored)
        : await holdsEntries(writer, name)
  }
  await announced(writer, name, true)
  return { name }
}
