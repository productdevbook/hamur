<script lang="ts">
  import type { ClassValue } from 'svelte/elements'
  import {
    Cascader as CascaderPrimitive,
    type CascaderInputProps,
  } from '@hamur/ui-svelte/cascader'
  import { cascaderInputClassName } from '../../styles/cascader.ts'
  import { cn } from '../../styles/utils.ts'

  let {
    ref = $bindable(null),
    class: className,
    ...restProps
  }: CascaderInputProps & {
    class?: ClassValue
  } = $props()
</script>

<CascaderPrimitive.Input
  bind:ref
  data-slot="cascader-input"
  class={cn(cascaderInputClassName, className)}
  {...restProps}
/>
