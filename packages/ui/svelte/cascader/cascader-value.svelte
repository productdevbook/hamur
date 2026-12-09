<script lang="ts">
  import type { ClassValue } from 'svelte/elements'
  import {
    Cascader as CascaderPrimitive,
    type CascaderValueProps,
  } from '@hamur/ui-svelte/cascader'
  import { cascaderValueClassName } from '../../styles/cascader.ts'
  import { cn } from '../../styles/utils.ts'

  let {
    ref = $bindable(null),
    class: className,
    ...restProps
  }: CascaderValueProps & {
    class?: ClassValue
  } = $props()
</script>

<CascaderPrimitive.Value
  bind:ref
  data-slot="cascader-value"
  class={cn(cascaderValueClassName, className)}
  {...restProps}
/>
