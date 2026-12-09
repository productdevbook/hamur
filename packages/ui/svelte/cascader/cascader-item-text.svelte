<script lang="ts">
  import type { ClassValue } from 'svelte/elements'
  import {
    Cascader as CascaderPrimitive,
    type CascaderItemTextProps,
  } from '@hamur/ui-svelte/cascader'
  import { cascaderItemTextClassName } from '../../styles/cascader.ts'
  import { cn } from '../../styles/utils.ts'

  let {
    ref = $bindable(null),
    class: className,
    ...restProps
  }: CascaderItemTextProps & {
    class?: ClassValue
  } = $props()
</script>

<CascaderPrimitive.ItemText
  bind:ref
  data-slot="cascader-item-text"
  class={cn(cascaderItemTextClassName, className)}
  {...restProps}
/>
