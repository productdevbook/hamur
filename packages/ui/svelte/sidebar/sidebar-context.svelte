<script lang="ts" module>
  import { getContext, setContext, type Snippet } from 'svelte'
  import { Dialog as SheetPrimitive } from '@hamur/ui-svelte/dialog'

  // Internal to the sidebar item, not exported from index.ts: the Svelte form of React's
  // `SidebarContext.Provider`. React's `SidebarProvider` returns the provider from the Collapsible
  // root's `render` function; a Svelte `render` snippet cannot call `setContext`, so the snippet
  // renders this component, which provides shadcn's context as getters over its props. It holds
  // no state of its own (10 · As built, BN-324).

  export const SIDEBAR_WIDTH = '16rem'
  export const SIDEBAR_WIDTH_MOBILE = '18rem'
  export const SIDEBAR_WIDTH_ICON = '3rem'
  // shadcn's `use-mobile` breakpoint: below 768px.
  export const SIDEBAR_MOBILE_QUERY = '(max-width: 767px)'

  // The mobile sheet's Base UI handle, module-level as toast's manager: `SidebarTrigger` and
  // `SidebarRail` open the sheet that `Sidebar` renders below the breakpoint, wherever they are.
  export const sidebarSheet = SheetPrimitive.createHandle()

  export type SidebarContextProps = {
    readonly state: 'expanded' | 'collapsed'
    readonly open: boolean
    readonly isMobile: boolean
  }

  const key = Symbol('sidebar')

  /** shadcn's `useSidebar`: an object of getters, read in markup or a `$derived`. */
  export function useSidebar(): SidebarContextProps {
    const context = getContext<SidebarContextProps | undefined>(key)
    if (!context) {
      throw new Error(
        'Base UI: useSidebar must be used within a SidebarProvider. ' +
          'The sidebar parts read their open state from it. ' +
          'Wrap the sidebar and its trigger in <SidebarProvider>.',
      )
    }

    return context
  }
</script>

<script lang="ts">
  let {
    open,
    isMobile,
    children,
  }: { open: boolean; isMobile: boolean; children?: Snippet } = $props()

  setContext<SidebarContextProps>(key, {
    get state() {
      return open ? 'expanded' : 'collapsed'
    },
    get open() {
      return open
    },
    get isMobile() {
      return isMobile
    },
  })
</script>

{@render children?.()}
