<script lang="ts">
  import type { ClassValue } from 'svelte/elements'
  import {
    NavigationMenu as NavigationMenuPrimitive,
    type NavigationMenuPositionerProps,
  } from '@hamur/ui-svelte/navigation-menu'
  import {
    navigationMenuPopupClassName,
    navigationMenuPositionerClassName,
    navigationMenuViewportClassName,
  } from '../../styles/navigation-menu.ts'
  import { cn } from '../../styles/utils.ts'

  let {
    ref = $bindable(null),
    class: className,
    side = 'bottom',
    sideOffset = 8,
    align = 'start',
    alignOffset = 0,
    ...restProps
  }: NavigationMenuPositionerProps & { class?: ClassValue } = $props()
</script>

<NavigationMenuPrimitive.Portal>
  <NavigationMenuPrimitive.Positioner
    bind:ref
    {side}
    {sideOffset}
    {align}
    {alignOffset}
    class={cn(navigationMenuPositionerClassName, className)}
    {...restProps}
  >
    <NavigationMenuPrimitive.Popup class={navigationMenuPopupClassName}>
      <NavigationMenuPrimitive.Viewport class={navigationMenuViewportClassName} />
    </NavigationMenuPrimitive.Popup>
  </NavigationMenuPrimitive.Positioner>
</NavigationMenuPrimitive.Portal>
