<script lang="ts">
  import type { ClassValue } from 'svelte/elements'
  import {
    Cascader as CascaderPrimitive,
    type CascaderStatusProps,
  } from '@hamur/ui-svelte/cascader'
  import { cascaderStatusClassName } from '../../styles/cascader.ts'
  import { cn } from '../../styles/utils.ts'

  let {
    ref = $bindable(null),
    class: className,
    ...restProps
  }: CascaderStatusProps & {
    class?: ClassValue
  } = $props()
</script>

<CascaderPrimitive.Status
  bind:ref
  data-slot="cascader-status"
  class={cn(cascaderStatusClassName, className)}
  {...restProps}
/>
