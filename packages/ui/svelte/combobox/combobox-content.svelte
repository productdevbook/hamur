<script lang="ts">
  import type { ClassValue } from 'svelte/elements'
  import {
    Combobox as ComboboxPrimitive,
    type ComboboxPopupProps,
    type ComboboxPositionerProps,
  } from '@hamur/ui-svelte/combobox'
  import {
    comboboxContentClassName,
    comboboxContentPositionerClassName,
  } from '../../styles/combobox.ts'
  import { cn } from '../../styles/utils.ts'

  let {
    ref = $bindable(null),
    class: className,
    side = 'bottom',
    sideOffset = 6,
    align = 'start',
    alignOffset = 0,
    anchor,
    positionerProps,
    ...restProps
  }: ComboboxPopupProps &
    Pick<ComboboxPositionerProps, 'side' | 'align' | 'sideOffset' | 'alignOffset' | 'anchor'> & {
      positionerProps?: Pick<ComboboxPositionerProps, 'anchor' | 'positionMethod' | 'collisionBoundary' | 'collisionPadding' | 'sticky' | 'arrowPadding' | 'disableAnchorTracking' | 'collisionAvoidance'>; class?: ClassValue
    } = $props()
</script>

<ComboboxPrimitive.Portal>
  <ComboboxPrimitive.Positioner
    {side}
    {sideOffset}
    {align}
    {alignOffset}
    {anchor}
    class={comboboxContentPositionerClassName}
    {...positionerProps}
  >
    <ComboboxPrimitive.Popup
      bind:ref
      data-slot="combobox-content"
      data-chips={!!(positionerProps?.anchor ?? anchor)}
      class={cn(comboboxContentClassName, className)}
      {...restProps}
    />
  </ComboboxPrimitive.Positioner>
</ComboboxPrimitive.Portal>
