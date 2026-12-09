<script lang="ts">
  import type { ClassValue } from 'svelte/elements'
  import {
    Cascader as CascaderPrimitive,
    type CascaderPositionerProps,
  } from '@hamur/ui-svelte/cascader'
  import { cascaderPositionerClassName } from '../../styles/cascader.ts'
  import { cn } from '../../styles/utils.ts'

  let {
    ref = $bindable(null),
    class: className,
    sideOffset = 4,
    ...restProps
  }: CascaderPositionerProps & {
    class?: ClassValue
  } = $props()
</script>

<CascaderPrimitive.Positioner
  bind:ref
  data-slot="cascader-positioner"
  {sideOffset}
  class={cn(cascaderPositionerClassName, className)}
  {...restProps}
/>
