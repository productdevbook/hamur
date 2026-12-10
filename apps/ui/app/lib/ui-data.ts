/**
 * The `/ui` pages' data as a page's `load` reads it. It comes from modules `ui-vite.ts` builds from
 * `packages/ui`, so a `load` holds no file access and runs in the browser as on the server; an
 * item's or a guide's data is a module of its own, loaded when its page asks.
 */
/// <reference path="./ui-virtual.d.ts" />
import { notFound } from 'hamur/app'
import { components, guides, items, themeCount, tools } from 'virtual:ui/index'
import type { UiNavItem } from '../components/Sections'
import type { UiGuides, UiItem, UiItemData } from './ui-code'
import { DOCS_ONLY, POINTERS, soonOf, titleOf } from './ui-plan'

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

/** The sidebar's Components group: the built items and the pointer pages, then the planned ones as "soon". */
export function uiNav(): UiNavItem[] {
  const built: UiNavItem[] = [
    ...items.map(({ name, title }) => ({ name, title })),
    ...[...Object.keys(POINTERS), ...DOCS_ONLY].map((name) => ({ name, title: titleOf(name) })),
  ]
  const names = new Set(built.map((item) => item.name))
  const soon = soonOf(names).map((name): UiNavItem => ({ name, title: titleOf(name), soon: true }))
  return [...built.toSorted(byTitle), ...soon.toSorted(byTitle)]
}
