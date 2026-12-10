/**
 * The `/ui` section's layout route: its loader gives every `/ui` page the sidebar's Components
 * group (the built items and the pointer pages such as Sonner, then the planned ones as "soon"), so
 * no page loads it on its own.
 * The shell reads it with `useUiNav()` (`components/Sections.tsx`).
 */
import { Outlet } from 'react-router'
import type { UiNavItem } from '../../components/Sections'
import { DOCS_ONLY, POINTERS, soonOf, titleOf } from '../../lib/ui-plan'
import { uiItems } from '../../lib/ui-registry.server'

const byTitle = (a: UiNavItem, b: UiNavItem) => a.title.localeCompare(b.title, 'en')

export async function loader() {
  const built: UiNavItem[] = [
    ...uiItems().map(({ name, title }) => ({ name, title })),
    ...[...Object.keys(POINTERS), ...DOCS_ONLY].map((name) => ({ name, title: titleOf(name) })),
  ]
  const names = new Set(built.map((item) => item.name))
  const soon = soonOf(names).map((name): UiNavItem => ({ name, title: titleOf(name), soon: true }))
  return { nav: [...built.toSorted(byTitle), ...soon.toSorted(byTitle)] as UiNavItem[] }
}

export default function UiSectionLayout() {
  return <Outlet />
}
