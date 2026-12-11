/**
 * The `/ui` section's parent page: its `load` gives every `/ui` page the sidebar's Components group
 * (the built items and the pointer pages such as Sonner, then the planned ones as "soon"), so no
 * page loads it on its own. The shell reads it with `useUiNav()` (`components/Sections.tsx`).
 */
import { Outlet } from '@hamur/adapter-react'

export default function UiSection() {
  return <Outlet />
}
