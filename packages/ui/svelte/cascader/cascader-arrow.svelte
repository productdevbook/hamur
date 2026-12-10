<script lang="ts">
  import type { ClassValue } from 'svelte/elements'
  import {
    Cascader as CascaderPrimitive,
    type CascaderArrowProps,
  } from '@hamur/ui-svelte/cascader'
  import { cascaderArrowClassName } from '../../styles/cascader.ts'
  import { cn } from '../../styles/utils.ts'

  let {
    ref = $bindable(null),
    class: className,
    ...restProps
  }: CascaderArrowProps & {
    class?: ClassValue
  } = $props()
</script>

<CascaderPrimitive.Arrow
  bind:ref
  data-slot="cascader-arrow"
  class={cn(cascaderArrowClassName, className)}
  {...restProps}
/>
