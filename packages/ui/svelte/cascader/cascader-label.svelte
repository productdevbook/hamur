<script lang="ts">
  import type { ClassValue } from 'svelte/elements'
  import {
    Cascader as CascaderPrimitive,
    type CascaderLabelProps,
  } from '@hamur/ui-svelte/cascader'
  import { cascaderLabelClassName } from '../../styles/cascader.ts'
  import { cn } from '../../styles/utils.ts'

  let {
    ref = $bindable(null),
    class: className,
    ...restProps
  }: CascaderLabelProps & {
    class?: ClassValue
  } = $props()
</script>

<CascaderPrimitive.Label
  bind:ref
  data-slot="cascader-label"
  class={cn(cascaderLabelClassName, className)}
  {...restProps}
/>
