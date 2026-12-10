<script lang="ts">
  import type { ClassValue } from 'svelte/elements'
  import { Drawer as DrawerPrimitive, type DrawerPopupProps } from '@hamur/ui-svelte/drawer'
  import {
    drawerContentClassName,
    drawerPopupClassName,
    drawerViewportClassName,
  } from '../../styles/drawer.ts'
  import { cn } from '../../styles/utils.ts'
  import { getDrawerContext } from './drawer.svelte'
  import DrawerOverlay from './drawer-overlay.svelte'
  import DrawerPortal from './drawer-portal.svelte'
  import DrawerSwipeHandle from './drawer-swipe-handle.svelte'

  // `class` styles the popup, as in base-vega; the children go in Base UI's content inside it.
  let {
    ref = $bindable(null),
    class: className,
    children,
    ...restProps
  }: DrawerPopupProps & { class?: ClassValue } = $props()

  const context = getDrawerContext()
  const swipeAxis = $derived(
    context.swipeDirection === 'down' || context.swipeDirection === 'up' ? 'y' : 'x',
  )
</script>

<DrawerPortal>
  {#if context.modal === true}
    <DrawerOverlay data-snap-points={context.hasSnapPoints ? '' : undefined} />
  {/if}
  <DrawerPrimitive.Viewport
    data-slot="drawer-viewport"
    data-modal={context.modal}
    class={drawerViewportClassName}
  >
    <DrawerPrimitive.Popup
      bind:ref
      data-slot="drawer-popup"
      data-swipe-axis={swipeAxis}
      data-snap-points={context.hasSnapPoints ? '' : undefined}
      class={cn(drawerPopupClassName, className)}
      {...restProps}
    >
      {#if context.showSwipeHandle}
        <DrawerSwipeHandle />
      {/if}
      <DrawerPrimitive.Content data-slot="drawer-content" class={drawerContentClassName}>
        {@render children?.()}
      </DrawerPrimitive.Content>
    </DrawerPrimitive.Popup>
  </DrawerPrimitive.Viewport>
</DrawerPortal>
