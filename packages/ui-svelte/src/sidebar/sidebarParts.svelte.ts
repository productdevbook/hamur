import { useInstance } from '../internals/primitive.svelte'

/** A Group or a MenuItem makes its instance with the sidebar's. */
export function useSidebarSection(_uid: string) {
  const sidebar = useInstance('sidebar')
  if (!sidebar) {
    throw new Error(
      'Base UI: SidebarRootContext is missing. Sidebar parts must be placed within <Sidebar.Root>.',
    )
  }
  return () => ({ sidebar })
}
