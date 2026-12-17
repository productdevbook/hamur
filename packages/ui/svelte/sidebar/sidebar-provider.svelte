<script lang="ts">
  import { Sidebar as SidebarPrimitive } from '@hamur/ui-svelte/sidebar'
  import type { SidebarRootProps } from '@hamur/ui-svelte/sidebar'
  import type { ClassValue } from 'svelte/elements'
  import { sidebarWrapperClassName } from '../../styles/sidebar.ts'
  import { cn } from '../../styles/utils.ts'
  import SidebarContext from './sidebar-context.svelte'

  // shadcn's SidebarProvider keeps `open` and `openMobile` in state, writes a cookie, listens for
  // ⌘B and runs a media query. Here the headless Sidebar owns all of it: this is its Root
  // (`open`, `drawerOpen`, `drawerQuery`, `shortcut`, `storageKey`, `width` and the rest pass
  // through), `Sidebar` its Panel, `SidebarTrigger` and `SidebarRail` its Triggers. The Root's
  // `render` snippet hands its state to the internal `SidebarContext`. `side` and `collapsible`
  // map on the Root's `side` (`left` is `start`) and `collapsedTo` (`icon` is `rail`).

  // `Omit` drops every named prop of a type with an index signature, as Svelte's attributes have.
  type RootProps = {
    [K in keyof SidebarRootProps as string extends K
      ? never
      : number extends K
        ? never
        : K extends 'class' | 'side' | 'collapsedTo' | 'style'
          ? never
          : K]: SidebarRootProps[K]
  }

  let {
    ref = $bindable(null),
    side = 'left',
    collapsible = 'offcanvas',
    labels,
    class: className,
    style,
    children,
    ...restProps
  }: RootProps & {
    class?: ClassValue
    style?: string
    side?: 'left' | 'right' | 'start' | 'end'
    collapsible?: 'offcanvas' | 'icon'
  } = $props()
</script>

<SidebarPrimitive.Root
  bind:ref
  data-slot="sidebar-wrapper"
  side={side === 'right' || side === 'end' ? 'end' : 'start'}
  collapsedTo={collapsible === 'icon' ? 'rail' : 'hidden'}
  labels={{ trigger: 'Toggle Sidebar', ...labels }}
  style={`--sidebar-width-icon: 3rem;${style ? ` ${style}` : ''}`}
  class={cn(sidebarWrapperClassName, className)}
  {...restProps}
>
  {#snippet render(props, state)}
    <SidebarContext open={state.open} drawer={state.drawer}>
      <div {...props}>{@render props.children?.()}</div>
    </SidebarContext>
  {/snippet}
  {@render children?.()}
</SidebarPrimitive.Root>
