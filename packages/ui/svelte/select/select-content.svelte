<script lang="ts">
  import type { ClassValue } from 'svelte/elements'
  import {
    Select as SelectPrimitive,
    type SelectPopupProps,
    type SelectPositionerProps,
  } from '@hamur/ui-svelte/select'
  import { selectContentClassName, selectContentPositionerClassName } from '../../styles/select.ts'
  import { cn } from '../../styles/utils.ts'
  import SelectScrollDownButton from './select-scroll-down-button.svelte'
  import SelectScrollUpButton from './select-scroll-up-button.svelte'

  let {
    ref = $bindable(null),
    class: className,
    children,
    side = 'bottom',
    sideOffset = 4,
    align = 'center',
    alignOffset = 0,
    alignItemWithTrigger = true,
    ...restProps
  }: SelectPopupProps &
    Pick<
      SelectPositionerProps,
      'align' | 'alignOffset' | 'side' | 'sideOffset' | 'alignItemWithTrigger'
    > & { class?: ClassValue } = $props()
</script>

<SelectPrimitive.Portal>
  <SelectPrimitive.Positioner
    {side}
    {sideOffset}
    {align}
    {alignOffset}
    {alignItemWithTrigger}
    class={selectContentPositionerClassName}
  >
    <SelectPrimitive.Popup
      bind:ref
      data-slot="select-content"
      data-align-trigger={alignItemWithTrigger}
      class={cn(selectContentClassName, className)}
      {...restProps}
    >
      <SelectScrollUpButton />
      <SelectPrimitive.List>{@render children?.()}</SelectPrimitive.List>
      <SelectScrollDownButton />
    </SelectPrimitive.Popup>
  </SelectPrimitive.Positioner>
</SelectPrimitive.Portal>
