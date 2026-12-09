<script lang="ts">
  import type { ClassValue } from 'svelte/elements'
  import {
    Cascader as CascaderPrimitive,
    type CascaderColumnsProps,
  } from '@hamur/ui-svelte/cascader'
  import { cascaderColumnsClassName } from '../../styles/cascader.ts'
  import { cn } from '../../styles/utils.ts'

  let {
    ref = $bindable(null),
    class: className,
    ...restProps
  }: CascaderColumnsProps & {
    class?: ClassValue
  } = $props()
</script>

<CascaderPrimitive.Columns
  bind:ref
  data-slot="cascader-columns"
  class={cn(cascaderColumnsClassName, className)}
  {...restProps}
/>
