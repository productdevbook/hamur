import {
  cacheTag,
  createError,
  enqueue,
  revalidateTag,
  useLogger,
  useSiteConfig,
  type HamurEvent,
  type TaskName,
} from "hamur/server"
import { isCacheFork } from "hamur/server/internal"
import type { Database } from "@hamur/db"
import type { CmsMenuItem } from "../types.ts"
import { menusTag } from "./cache-tags.ts"
import { bindAs, bindJson, readJson, statement, type Bind, type Dialect } from "./publish.ts"
import type { AskRebuild } from "./rebuild.ts"

/** The ids one query of entries names, below the 100 values a D1 statement binds. */
const CHUNK = 90

/** The entries of `ids` in `collection` that the request may read, each with its current path. */
export type EntryPaths = (
  event: HamurEvent,
  collection: string,
  ids: string[],
) => Promise<ReadonlyArray<{ id: string; path?: string | null }>>

/** `"posts/a"` as its collection and id; an id may hold a `/`. */
export function entryRef(entry: string): { collection: string; id: string } | undefined {
  const at = entry.indexOf("/")
  return at > 0 && at < entry.length - 1 ? { collection: entry.slice(0, at), id: entry.slice(at + 1) } : undefined
}

/** The entries the items name, as their collections with the ids of each. */
export function refsOf(
  items: readonly CmsMenuItem[],
  found = new Map<string, Set<string>>(),
): Map<string, Set<string>> {
  for (const { entry, children } of items) {
    const ref = entry === undefined ? undefined : entryRef(entry)
    if (ref) found.set(ref.collection, (found.get(ref.collection) ?? new Set()).add(ref.id))
    if (children) refsOf(children, found)
  }
  return found
}

/** The items with the path of each entry as `url`; an item whose entry cannot be read keeps only its readable children, or goes. */
function resolved(items: readonly CmsMenuItem[], paths: ReadonlyMap<string, string>): CmsMenuItem[] {
  return items.flatMap(({ label, entry, url, children }) => {
    const below = children ? resolved(children, paths) : []
    const more = below.length ? { children: below } : {}
    if (entry === undefined) return [{ label, ...(url === undefined ? {} : { url }), ...more }]
    const path = paths.get(entry)
    if (path !== undefined) return [{ label, entry, url: path, ...more }]
    return below.length ? [{ label, ...more }] : []
  })
}

/** `useMenu` over a connection and the entries of the app's collections. */
export function createMenuReader({ database, entries }: { database: () => Database; entries: EntryPaths }) {
  return async (event: HamurEvent, name: string): Promise<CmsMenuItem[]> => {
    const { tenant } = useSiteConfig(event)
    if (isCacheFork(event)) await cacheTag(event, menusTag(tenant))
    const db = database()
    const row = await db.first<{
      items: unknown
    }>`SELECT items FROM cms_menus WHERE tenant_id = ${tenant} AND name = ${name} ORDER BY id`
    if (!row) return []
    const items = readJson(db.dialect, row.items) as CmsMenuItem[]
    const paths = new Map<string, string>()
    for (const [collection, set] of refsOf(items)) {
      const ids = [...set]
      for (let at = 0; at < ids.length; at += CHUNK)
        for (const { id, path } of await entries(event, collection, ids.slice(at, at + CHUNK)))
          if (typeof path === "string") paths.set(`${collection}/${id}`, path)
    }
    return resolved(items, paths)
  }
}

const bad = (message: string) => createError({ status: 400, message })

const shown = (value: unknown) => JSON.stringify(value) ?? String(value)

const KEYS = new Set(["label", "entry", "url", "children"])

/** A path, a query or a fragment of the site, or a URL a link may open: never `javascript:` or another scheme that runs. */
const LINK = /^(?:[/?#]|https?:\/\/|mailto:|tel:)[^\x00-\x1f\x7f]*$/i

/** The characters a label may have. An item stored with more is still read, and kept by its marker. */
const LABEL_MAX = 200

/** What the items of a menu write are checked against. */
export interface MenuItemRules {
  /** The collections an `entry` may be of; any when it is left out. */
  collections?: readonly string[]
  /** Those of them that not everyone reads, which no `entry` is of: a menu is one answer for every visitor. */
  closed?: readonly string[]
  /** The stored item a `hidden` marker stands for, `undefined` for one that is not of this menu. */
  kept?(marker: string): Pick<CmsMenuItem, "label" | "entry"> | undefined
}

/** The items of a menu write, or a 400, 422 for a label that is too long, that names the place of the first wrong one, such as `items[0].children[1].url`. */
export function menuItems(value: unknown, rules: MenuItemRules = {}, at = "items"): CmsMenuItem[] {
  if (!Array.isArray(value)) throw bad(`${at} must be an array of menu items (got ${shown(value)})`)
  return value.map((item: unknown, index) => {
    const here = `${at}[${index}]`
    if (typeof item !== "object" || item === null || Array.isArray(item))
      throw bad(`${here} must be a menu item, { label, entry?, url?, children? } (got ${shown(item)})`)
    const { label, entry, url, children, hidden } = item as Record<string, unknown>
    const below = () => (children === undefined ? {} : { children: menuItems(children, rules, `${here}.children`) })
    if (hidden !== undefined) {
      const more = Object.keys(item).find((key) => key !== "hidden" && key !== "children")
      if (more !== undefined) throw bad(`${here}.${more} is not a field of a hidden item`)
      const stored = typeof hidden === "string" ? rules.kept?.(hidden) : undefined
      if (!stored) throw bad(`${here}.hidden stands for no item of this menu; reload the menu`)
      return { ...stored, ...below() }
    }
    const unknown = Object.keys(item).find((key) => !KEYS.has(key))
    if (unknown !== undefined) throw bad(`${here}.${unknown} is not a field of a menu item`)
    if (typeof label !== "string" || label.trim() === "")
      throw bad(`${here}.label must be a string that is not empty (got ${shown(label)})`)
    const length = [...label].length
    if (length > LABEL_MAX)
      throw createError({
        status: 422,
        message: `${here}.label must be at most ${LABEL_MAX} characters (got ${length})`,
      })
    if (entry !== undefined && (typeof entry !== "string" || !entryRef(entry)))
      throw bad(`${here}.entry must be "<collection>/<id>" (got ${shown(entry)})`)
    const collection = entry === undefined ? undefined : entryRef(entry as string)!.collection
    if (collection !== undefined && rules.collections && !rules.collections.includes(collection))
      throw bad(`entry ${shown(entry)}: no collection ${shown(collection)} on this site`)
    if (collection !== undefined && rules.closed?.includes(collection))
      throw createError({
        status: 422,
        message: `entry ${shown(entry)}: the collection ${shown(collection)} is not open to everyone, and a menu is; use the url of the page`,
      })
    if (url !== undefined && (typeof url !== "string" || !LINK.test(url)))
      throw bad(
        `${here}.url must be a path that starts with "/", or an http, https, mailto or tel URL (got ${shown(url)})`,
      )
    if (entry !== undefined && url !== undefined) throw bad(`${here} sets entry and url; an item has one of them`)
    return {
      label,
      ...(entry === undefined ? {} : { entry: entry as string }),
      ...(url === undefined ? {} : { url: url as string }),
      ...below(),
    }
  })
}

/** One write of the menus of a tenant, for `cms:announce`. */
export interface MenuAnnouncement {
  tenant: string
  /** The `write_id` of the write's row in `cms_menu_writes`. */
  menus: string
}

/** Who writes a menu. */
export interface MenuWriter {
  db: Database
  tenant: string
  /** The user of the audit row. */
  user?: string
  now?: Date
  /** How a committed write is announced; default `enqueue("cms:announce", …)`. */
  announce?(announcement: MenuAnnouncement): Promise<void>
}

/** A menu as it is stored. */
export interface StoredMenu {
  name: string
  version: number
  items: CmsMenuItem[]
}

/** An item as the admin shows it: one for an entry the member may not read holds a marker, which a save sends back to keep it. */
export type AdminMenuItem =
  | (Omit<CmsMenuItem, "children"> & { hidden?: undefined; children?: AdminMenuItem[] })
  | { hidden: string; children?: AdminMenuItem[] }

/** A menu as the admin edits it. */
export interface AdminMenu {
  name: string
  version: number
  items: AdminMenuItem[]
}

/** Every menu of `tenant`, by name. */
export async function listMenus(db: Database, tenant: string): Promise<StoredMenu[]> {
  const rows = await db.sql<{
    name: string
    version: number | string
    items: unknown
  }>`SELECT name, version, items FROM cms_menus WHERE tenant_id = ${tenant}`
  // MySQL's sort buffer holds whole rows, and fails on a menu larger than it.
  return rows
    .map(({ name, version, items }) => ({
      name,
      version: Number(version),
      items: readJson(db.dialect, items) as CmsMenuItem[],
    }))
    .sort((one, two) => (one.name < two.name ? -1 : one.name > two.name ? 1 : 0))
}

/** The statement of a menu write's batch that keeps the write in `cms_menu_writes` until it is announced. */
const unannounced = (db: Database, tenant: string, writeId: string) =>
  db.run`${statement((bind, dialect) => {
    const conflict =
      dialect === "mysql"
        ? "ON DUPLICATE KEY UPDATE write_id = VALUES(write_id)"
        : "ON CONFLICT (tenant_id) DO UPDATE SET write_id = excluded.write_id"
    return `INSERT INTO cms_menu_writes (tenant_id, write_id) VALUES (${bind(tenant)}, ${bind(writeId)}) ${conflict}`
  })}`

/**
 * Drops what read a menu of the tenant, then the write's row, unless a later write has taken it. A rebuild is asked for while the row is
 * there, so a write another announce was through with, or a later one took over, asks for none.
 */
export async function announceMenus(
  db: Database,
  { tenant, menus }: MenuAnnouncement,
  rebuild?: AskRebuild,
): Promise<void> {
  await revalidateTag(menusTag(tenant), { mode: "expire" })
  const pending =
    rebuild &&
    (await db.first`SELECT write_id FROM cms_menu_writes WHERE tenant_id = ${tenant} AND write_id = ${menus}`)
  if (pending) await rebuild?.ask()
  await db.run`DELETE FROM cms_menu_writes WHERE tenant_id = ${tenant} AND write_id = ${menus}`
  if (pending) await rebuild?.post?.()
}

/** Hands the committed write to `cms:announce`; a queue that refuses it is logged, and the sweep of `cms:due` announces it. */
async function announced({ tenant, announce }: MenuWriter, menus: string): Promise<void> {
  try {
    await (announce ?? ((payload) => enqueue("cms:announce" as TaskName, payload as never)))({ tenant, menus })
  } catch (error) {
    useLogger()
      .child({ name: "cms" })
      .error(error, `cms: a menu of ${tenant} was written but not announced; the next sweep announces it`)
  }
}

type MenuChange = "create" | "update" | "delete"

const auditColumns = (
  bind: Bind,
  dialect: Dialect,
  { user, now = new Date() }: MenuWriter,
  name: string,
  change: MenuChange,
) => [
  bindAs(bind, dialect, crypto.randomUUID(), "text"),
  bindAs(bind, dialect, now, "timestamptz"),
  bindAs(bind, dialect, user ?? null, "text"),
  "'menu'",
  bindJson(bind, dialect, { name, change }),
]

const AUDIT = "INSERT INTO cms_audit (tenant_id, id, at, user_id, action, detail, version)"

/**
 * The menu `name` at `version`, locked until the batch ends, then the audit row of the `change` the batch makes to it. Unlocked, a write
 * that commits in between would leave an audit row of one that was refused.
 */
function audited(writer: MenuWriter, name: string, version: number, change: "update" | "delete") {
  const at = (bind: Bind) => `tenant_id = ${bind(writer.tenant)} AND id = ${bind(name)} AND version = ${bind(version)}`
  const { db } = writer
  return [
    db.run`${statement((bind) => `UPDATE cms_menus SET version = version WHERE ${at(bind)}`)}`,
    db.run`${statement(
      (bind, dialect) =>
        `${AUDIT} SELECT tenant_id, ${auditColumns(bind, dialect, writer, name, change).join(", ")}, version${change === "update" ? " + 1" : ""} FROM cms_menus WHERE ${at(bind)}`,
    )}`,
  ] as const
}

/** A new menu at version 1, whose name is its id, so a site has one menu of a name; 409 for a taken one. */
export async function createMenu(
  writer: MenuWriter,
  name: string,
  items: CmsMenuItem[],
): Promise<{ name: string; version: number }> {
  const { db, tenant, now = new Date() } = writer
  const writeId = crypto.randomUUID()
  const insert = statement(
    (bind, dialect) =>
      `INSERT INTO cms_menus (tenant_id, id, name, items, version, updated_at) VALUES (${bind(tenant)}, ${bind(name)}, ${bind(name)}, ${bindJson(bind, dialect, items)}, 1, ${bind(now)})`,
  )
  try {
    await db.batch([
      db.run`${insert}`,
      db.run`${statement(
        (bind, dialect) =>
          `${AUDIT} VALUES (${bind(tenant)}, ${auditColumns(bind, dialect, writer, name, "create").join(", ")}, 1)`,
      )}`,
      unannounced(db, tenant, writeId),
    ])
  } catch (error) {
    const taken = await db.first`SELECT id FROM cms_menus WHERE tenant_id = ${tenant} AND id = ${name}`
    throw taken ? createError({ status: 409, message: `the menu ${shown(name)} exists already` }) : error
  }
  await announced(writer, writeId)
  return { name, version: 1 }
}

/** The refusal of a menu write that changed no row: the menu is gone, or another write moved its version. */
async function refusal(db: Database, tenant: string, name: string, version: number) {
  const row = await db.first<{
    version: number | string
  }>`SELECT version FROM cms_menus WHERE tenant_id = ${tenant} AND id = ${name}`
  return row
    ? createError({
        status: 409,
        message: `This menu changed since you opened it (version ${version}, now ${Number(row.version)}). Reload to see the changes.`,
      })
    : createError({ status: 404, message: `no menu ${shown(name)} on this site` })
}

/** The items of the menu `name` at `version`, or the refusal a save at that version gets. */
export async function menuItemsAt(db: Database, tenant: string, name: string, version: number): Promise<CmsMenuItem[]> {
  const row = await db.first<{
    items: unknown
  }>`SELECT items FROM cms_menus WHERE tenant_id = ${tenant} AND id = ${name} AND version = ${version}`
  if (!row) throw await refusal(db, tenant, name, version)
  return readJson(db.dialect, row.items) as CmsMenuItem[]
}

/** A save of the items of a menu at the version the editor opened. */
export async function updateMenu(
  writer: MenuWriter,
  name: string,
  { version, items }: { version: number; items: CmsMenuItem[] },
): Promise<{ name: string; version: number }> {
  const { db, tenant, now = new Date() } = writer
  const writeId = crypto.randomUUID()
  const update = statement(
    (bind, dialect) =>
      `UPDATE cms_menus SET items = ${bindJson(bind, dialect, items)}, version = version + 1, updated_at = ${bind(now)} WHERE tenant_id = ${bind(tenant)} AND id = ${bind(name)} AND version = ${bind(version)}`,
  )
  const [, , written] = await db.batch([
    ...audited(writer, name, version, "update"),
    db.run`${update}`,
    unannounced(db, tenant, writeId),
  ])
  if (written.changes === 0) throw await refusal(db, tenant, name, version)
  await announced(writer, writeId)
  return { name, version: version + 1 }
}

/** Deletes a menu at the version the editor opened. */
export async function deleteMenu(writer: MenuWriter, name: string, { version }: { version: number }): Promise<void> {
  const { db, tenant } = writer
  const writeId = crypto.randomUUID()
  const [, , written] = await db.batch([
    ...audited(writer, name, version, "delete"),
    db.run`DELETE FROM cms_menus WHERE tenant_id = ${tenant} AND id = ${name} AND version = ${version}`,
    unannounced(db, tenant, writeId),
  ])
  if (written.changes === 0) throw await refusal(db, tenant, name, version)
  await announced(writer, writeId)
}
