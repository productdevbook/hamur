<script lang="ts" module>
  import { getContext, setContext, type Snippet } from 'svelte'

  // Internal to the sidebar item, not exported from index.ts: the Svelte form of React's
  // `SidebarContext.Provider`. The provider's Root hands its state to the `render` snippet; a snippet
  // cannot call `setContext`, so it renders this component, which provides shadcn's context as
  // getters over its props. It holds no state of its own.

  export type SidebarContextProps = {
    readonly state: 'expanded' | 'collapsed'
    readonly open: boolean
    readonly openMobile: boolean
    readonly isMobile: boolean
  }

  const key = Symbol('sidebar')

  /** shadcn's `useSidebar`: an object of getters, read in markup or a `$derived`. */
  export function useSidebar(): SidebarContextProps {
    const context = getContext<SidebarContextProps | undefined>(key)
    if (!context) {
      throw new Error(
        'Base UI: useSidebar must be used within a SidebarProvider. ' +
          'The sidebar parts read their state from it. ' +
          'Wrap the sidebar and its trigger in <SidebarProvider>.',
      )
    }

    return context
  }
</script>

<script lang="ts">
  let {
    open,
    drawer,
    children,
  }: { open: boolean; drawer: boolean; children?: Snippet } = $props()

  setContext<SidebarContextProps>(key, {
    get state() {
      return !drawer && !open ? 'collapsed' : 'expanded'
    },
    get open() {
      return !drawer && open
    },
    get openMobile() {
      return drawer && open
    },
    get isMobile() {
      return drawer
    },
  })
</script>

{@render children?.()}
