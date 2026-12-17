<script lang="ts">
  import type { ClassValue } from 'svelte/elements'
  import {
    Popconfirm as PopconfirmPrimitive,
    type PopconfirmPositionerProps,
  } from '@hamur/ui-svelte/popconfirm'
  import { popoverContentPositionerClassName } from '../../styles/popover.ts'
  import { cn } from '../../styles/utils.ts'

  let {
    ref = $bindable(null),
    class: className,
    align = 'center',
    sideOffset = 8,
    ...restProps
  }: PopconfirmPositionerProps & { class?: ClassValue } = $props()
</script>

<PopconfirmPrimitive.Positioner
  bind:ref
  data-slot="popconfirm-positioner"
  {align}
  {sideOffset}
  class={cn(popoverContentPositionerClassName, className)}
  {...restProps}
/>
