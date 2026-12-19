import { isHamurError, type HamurEvent } from "hamur/server"
import { sealFor, sha256Hex, unsealFor } from "hamur/server/internal"
import type { CmsMenuItem } from "../../types.ts"
import {
  menuItemsAt,
  refsOf,
  type AdminMenu,
  type AdminMenuItem,
  type MenuItemRules,
  type MenuWriter,
  type StoredMenu,
} from "../menus.ts"
import { allow } from "./access.ts"

const PURPOSE = "hamur-cms-menu-item"

/** What a marker seals: a name of one size for an item of a menu, whatever its label, which no other menu has. */
const nameOf = (
  tenant: string,
  menu: string,
  { label, entry }: Pick<CmsMenuItem, "label" | "entry">,
): Promise<string> => sha256Hex(JSON.stringify([tenant, menu, label, entry]))

/** The entries `menus` name that exist and whose draft the policies refuse the request's user, as `posts/a`. */
async function refusedEntries(event: HamurEvent, tenant: string, menus: readonly StoredMenu[]): Promise<Set<string>> {
  const refs = refsOf(menus.flatMap(({ items }) => items))
  const refused = new Set<string>()
  await Promise.all(
    [...refs].flatMap(([collection, ids]) =>
      [...ids].map(async (id) => {
        try {
          await allow(event, tenant, "Cms::readDrafts", { collection, id })
        } catch (error) {
          if (!isHamurError(error) || (error.status !== 403 && error.status !== 404)) throw error
          if (error.status === 403) refused.add(`${collection}/${id}`)
        }
      }),
    ),
  )
  return refused
}

/** `menus` as the request's user may see them: an item for an entry the user may not read stays in its place as a marker. */
export async function shownMenus(
  event: HamurEvent,
  tenant: string,
  menus: readonly StoredMenu[],
): Promise<AdminMenu[]> {
  const refused = await refusedEntries(event, tenant, menus)
  const shown = (menu: string, items: readonly CmsMenuItem[]): Promise<AdminMenuItem[]> =>
    Promise.all(
      items.map(async ({ children, ...item }): Promise<AdminMenuItem> => {
        const below = children ? { children: await shown(menu, children) } : {}
        if (item.entry === undefined || !refused.has(item.entry)) return { ...item, ...below }
        return { hidden: await sealFor(await nameOf(tenant, menu, item), { purpose: PURPOSE }), ...below }
      }),
    )
  return Promise.all(menus.map(async (menu) => ({ ...menu, items: await shown(menu.name, menu.items) })))
}

/** Every `hidden` of the items of a write, which no one has checked yet. */
function markersOf(value: unknown, found = new Set<string>()): Set<string> {
  if (!Array.isArray(value)) return found
  for (const item of value as unknown[]) {
    if (typeof item !== "object" || item === null) continue
    const { hidden, children } = item as Record<string, unknown>
    if (typeof hidden === "string") found.add(hidden)
    markersOf(children, found)
  }
  return found
}

/**
 * The items the markers of a save stand for, as the menu holds them at `version`. A marker stands for one item, once, and for none when
 * it is made up, of another menu or of an item that is gone.
 */
export async function keptItems(
  { db, tenant }: MenuWriter,
  menu: string,
  version: number,
  items: unknown,
): Promise<NonNullable<MenuItemRules["kept"]>> {
  const markers = markersOf(items)
  if (!markers.size) return () => undefined
  const left = new Map<string, Array<Pick<CmsMenuItem, "label" | "entry">>>()
  const collect = async (stored: readonly CmsMenuItem[]): Promise<void> => {
    for (const { label, entry, children } of stored) {
      if (entry !== undefined) {
        const name = await nameOf(tenant, menu, { label, entry })
        const same = left.get(name)
        if (same) same.push({ label, entry })
        else left.set(name, [{ label, entry }])
      }
      if (children) await collect(children)
    }
  }
  await collect(await menuItemsAt(db, tenant, menu, version))
  const opened = new Map<string, string>()
  for (const marker of markers) {
    const name = await unsealFor<string>(marker, { purpose: PURPOSE })
    if (name !== undefined) opened.set(marker, name)
  }
  return (marker) => {
    const name = opened.get(marker)
    opened.delete(marker)
    return name === undefined ? undefined : left.get(name)?.pop()
  }
}
