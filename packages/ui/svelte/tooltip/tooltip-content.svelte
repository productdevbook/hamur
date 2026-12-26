<script lang="ts" module>
  import {
    tooltipArrowClassName,
    tooltipContentClassName,
    tooltipContentPositionerClassName,
  } from '../../styles/tooltip.ts'
</script>

<script lang="ts">
  import type { ClassValue } from 'svelte/elements'
  import {
    Tooltip as TooltipPrimitive,
    type TooltipPopupProps,
    type TooltipPositionerProps,
  } from '@hamur/ui-svelte/tooltip'
  import { cn } from '../../styles/utils.ts'

  let {
    ref = $bindable(null),
    class: className,
    side = 'top',
    sideOffset = 4,
    align = 'center',
    alignOffset = 0,
    children,
    positionerProps,
    ...restProps
  }: TooltipPopupProps &
    Pick<TooltipPositionerProps, 'align' | 'alignOffset' | 'side' | 'sideOffset'> & {
      positionerProps?: Pick<TooltipPositionerProps, 'anchor' | 'positionMethod' | 'collisionBoundary' | 'collisionPadding' | 'sticky' | 'arrowPadding' | 'disableAnchorTracking' | 'collisionAvoidance'>; class?: ClassValue
    } = $props()
</script>

<TooltipPrimitive.Portal>
  <TooltipPrimitive.Positioner
    {align}
    {alignOffset}
    {side}
    {sideOffset}
    class={tooltipContentPositionerClassName}
    {...positionerProps}
  >
    <TooltipPrimitive.Popup
      bind:ref
      data-slot="tooltip-content"
      class={cn(tooltipContentClassName, className)}
      {...restProps}
    >
      {@render children?.()}<TooltipPrimitive.Arrow class={tooltipArrowClassName} />
    </TooltipPrimitive.Popup>
  </TooltipPrimitive.Positioner>
</TooltipPrimitive.Portal>
