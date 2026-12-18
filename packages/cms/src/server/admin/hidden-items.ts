import { isHamurError, type HamurEvent } from "hamur/server"
import { sealFor, unsealFor } from "hamur/server/internal"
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

/** What a marker holds, sealed: no one who reads it learns the entry, and no other menu takes it. */
interface SealedItem {
  tenant: string
  menu: string
  label: string
  entry: string
}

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
        const { label, entry } = item
        if (entry === undefined || !refused.has(entry)) return { ...item, ...below }
        const sealed: SealedItem = { tenant, menu, label, entry }
        return { hidden: await sealFor(sealed, { purpose: PURPOSE }), ...below }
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

const keyOf = ({ label, entry }: Pick<CmsMenuItem, "label" | "entry">) => JSON.stringify([label, entry])

/**
 * The items the markers of a save stand for, each as often as the menu holds it at `version`: a marker of another menu, one made up and
 * one of an item that is gone stand for none.
 */
export async function keptItems(
  { db, tenant }: MenuWriter,
  menu: string,
  version: number,
  items: unknown,
): Promise<NonNullable<MenuItemRules["kept"]>> {
  const markers = markersOf(items)
  if (!markers.size) return () => undefined
  const left = new Map<string, number>()
  const count = (stored: readonly CmsMenuItem[]): void => {
    for (const item of stored) {
      left.set(keyOf(item), (left.get(keyOf(item)) ?? 0) + 1)
      if (item.children) count(item.children)
    }
  }
  count(await menuItemsAt(db, tenant, menu, version))
  const opened = new Map<string, SealedItem>()
  for (const marker of markers) {
    const item = await unsealFor<SealedItem>(marker, { purpose: PURPOSE })
    if (item?.tenant === tenant && item.menu === menu) opened.set(marker, item)
  }
  return (marker) => {
    const item = opened.get(marker)
    const more = item ? (left.get(keyOf(item)) ?? 0) : 0
    if (!item || !more) return undefined
    left.set(keyOf(item), more - 1)
    return { label: item.label, entry: item.entry }
  }
}
