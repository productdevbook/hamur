<script lang="ts">
  import type { ClassValue } from 'svelte/elements'
  import {
    Menu as MenuPrimitive,
    type MenuPopupProps,
    type MenuPositionerProps,
  } from '@hamur/ui-svelte/menu'
  import {
    dropdownMenuContentClassName,
    dropdownMenuContentPositionerClassName,
  } from '../../styles/dropdown-menu.ts'
  import { cn } from '../../styles/utils.ts'

  let {
    ref = $bindable(null),
    class: className,
    align = 'start',
    alignOffset = 0,
    side = 'bottom',
    sideOffset = 4,
    positionerProps,
    ...restProps
  }: MenuPopupProps &
    Pick<MenuPositionerProps, 'align' | 'alignOffset' | 'side' | 'sideOffset'> & {
      positionerProps?: Pick<MenuPositionerProps, 'anchor' | 'positionMethod' | 'collisionBoundary' | 'collisionPadding' | 'sticky' | 'arrowPadding' | 'disableAnchorTracking' | 'collisionAvoidance'>; class?: ClassValue
    } = $props()
</script>

<MenuPrimitive.Portal>
  <MenuPrimitive.Positioner
    class={dropdownMenuContentPositionerClassName}
    {align}
    {alignOffset}
    {side}
    {sideOffset}
    {...positionerProps}
  >
    <MenuPrimitive.Popup
      bind:ref
      data-slot="dropdown-menu-content"
      class={cn(dropdownMenuContentClassName, className)}
      {...restProps}
    />
  </MenuPrimitive.Positioner>
</MenuPrimitive.Portal>
