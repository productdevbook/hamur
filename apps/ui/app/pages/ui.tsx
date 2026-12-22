/**
 * The `/ui` section's parent page: its read gives every `/ui` page the sidebar's Components group
 * (the built items and the pointer pages such as Sonner, then the planned ones as "soon"), so no
 * page reads it on its own. The shell reads it with `useUiNav()` (`components/Sections.tsx`).
 */
import { Outlet, read } from '@hamur/adapter-react'
import { getUiNav } from '#server'

export const reads = { nav: read(getUiNav) }

export default function UiSection() {
  return <Outlet />
}
