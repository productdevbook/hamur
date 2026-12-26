<script lang="ts" module>
  import {
    hoverCardContentClassName,
    hoverCardContentPositionerClassName,
  } from '../../styles/hover-card.ts'
</script>

<script lang="ts">
  import type { ClassValue } from 'svelte/elements'
  import {
    PreviewCard as PreviewCardPrimitive,
    type PreviewCardPopupProps,
    type PreviewCardPositionerProps,
  } from '@hamur/ui-svelte/preview-card'
  import { cn } from '../../styles/utils.ts'

  let {
    ref = $bindable(null),
    class: className,
    side = 'bottom',
    sideOffset = 4,
    align = 'center',
    alignOffset = 4,
    positionerProps,
    ...restProps
  }: PreviewCardPopupProps &
    Pick<PreviewCardPositionerProps, 'align' | 'alignOffset' | 'side' | 'sideOffset'> & {
      positionerProps?: Pick<PreviewCardPositionerProps, 'anchor' | 'positionMethod' | 'collisionBoundary' | 'collisionPadding' | 'sticky' | 'arrowPadding' | 'disableAnchorTracking' | 'collisionAvoidance'>; class?: ClassValue
    } = $props()
</script>

<PreviewCardPrimitive.Portal data-slot="hover-card-portal">
  <PreviewCardPrimitive.Positioner
    {align}
    {alignOffset}
    {side}
    {sideOffset}
    class={hoverCardContentPositionerClassName}
    {...positionerProps}
  >
    <PreviewCardPrimitive.Popup
      bind:ref
      data-slot="hover-card-content"
      class={cn(hoverCardContentClassName, className)}
      {...restProps}
    />
  </PreviewCardPrimitive.Positioner>
</PreviewCardPrimitive.Portal>
