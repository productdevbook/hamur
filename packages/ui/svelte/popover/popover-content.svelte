<script lang="ts">
  import type { ClassValue } from 'svelte/elements'
  import {
    Popover as PopoverPrimitive,
    type PopoverPopupProps,
    type PopoverPositionerProps,
  } from '@hamur/ui-svelte/popover'
  import {
    popoverContentClassName,
    popoverScrollClassName,
    popoverContentPositionerClassName,
  } from '../../styles/popover.ts'
  import { cn } from '../../styles/utils.ts'

  let {
    ref = $bindable(null),
    class: className,
    align = 'center',
    alignOffset = 0,
    side = 'bottom',
    sideOffset = 4,
    positionerProps,
    ...restProps
  }: PopoverPopupProps &
    Pick<PopoverPositionerProps, 'align' | 'alignOffset' | 'side' | 'sideOffset'> & {
      positionerProps?: Pick<PopoverPositionerProps, 'anchor' | 'positionMethod' | 'collisionBoundary' | 'collisionPadding' | 'sticky' | 'arrowPadding' | 'disableAnchorTracking' | 'collisionAvoidance'>; class?: ClassValue
    } = $props()
</script>

<PopoverPrimitive.Portal>
  <PopoverPrimitive.Positioner
    {align}
    {alignOffset}
    {side}
    {sideOffset}
    class={popoverContentPositionerClassName}
    {...positionerProps}
  >
    <PopoverPrimitive.Popup
      bind:ref
      data-slot="popover-content"
      class={cn(popoverContentClassName, popoverScrollClassName, className)}
      {...restProps}
    />
  </PopoverPrimitive.Positioner>
</PopoverPrimitive.Portal>
