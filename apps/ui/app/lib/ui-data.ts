/**
 * The `/ui` pages' data as `server/ui.ts` answers it. It comes from modules `ui-vite.ts` builds from
 * `packages/ui`, since the deployed worker has no file system; an item's or a
 * guide's data is a module of its own, loaded when its page asks.
 */
/// <reference path="./ui-virtual.d.ts" />
import { notFound } from 'hamur/app'
import { components, guides, items, themeCount, tools } from 'virtual:ui/index'
import type { UiNavItem } from './nav'
import type { UiGuides, UiItem, UiItemData } from './ui-code'
import { DOCS_ONLY, POINTERS, UI_GROUPS, soonOf, titleOf } from './ui-plan'

export const uiItems = (): UiItem[] => items
export const uiTools = () => tools
export const uiThemeCount = () => themeCount

/** The page's data of the item `name`; no such item is a 404. */
export async function uiItemData(name: string): Promise<UiItemData> {
  const load = components[name]
  if (!load) notFound('No such component')
  return (await load()).default
}

/** The data of a guide page. */
export async function uiGuide<K extends keyof UiGuides>(page: K): Promise<UiGuides[K]> {
  const load = guides[page]
  if (!load) notFound('No such page')
  return (await load()).default as UiGuides[K]
}

const byTitle = (a: UiNavItem, b: UiNavItem) => a.title.localeCompare(b.title, 'en')

const groupOf = (name: string) =>
  UI_GROUPS.find((group) => group.items.includes(name))?.name ?? 'More'

/**
 * The sidebar's components, by the plan's groups: the built items and the pointer pages, then the
 * planned ones as "soon".
 */
export function uiNav(): UiNavItem[] {
  const entry = (name: string, title = titleOf(name)): UiNavItem => ({
    name,
    title,
    group: groupOf(name),
  })
  const built = [
    ...items.map(({ name, title }) => entry(name, title)),
    ...[...Object.keys(POINTERS), ...DOCS_ONLY].map((name) => ({ ...entry(name), pointer: true })),
  ]
  const soon = soonOf(new Set(built.map((item) => item.name))).map((name) => ({
    ...entry(name),
    soon: true,
  }))
  const order = [...UI_GROUPS.map((group) => group.name), 'More']
  return [...built.toSorted(byTitle), ...soon.toSorted(byTitle)].toSorted(
    (a, b) => order.indexOf(a.group) - order.indexOf(b.group),
  )
}
