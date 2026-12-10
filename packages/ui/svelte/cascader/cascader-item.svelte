<script lang="ts">
  import type { ClassValue } from 'svelte/elements'
  import {
    Cascader as CascaderPrimitive,
    type CascaderItemProps,
  } from '@hamur/ui-svelte/cascader'
  import { cascaderItemClassName } from '../../styles/cascader.ts'
  import { cn } from '../../styles/utils.ts'

  let {
    ref = $bindable(null),
    class: className,
    ...restProps
  }: CascaderItemProps & {
    class?: ClassValue
  } = $props()
</script>

<CascaderPrimitive.Item
  bind:ref
  data-slot="cascader-item"
  class={cn(cascaderItemClassName, className)}
  {...restProps}
/>
