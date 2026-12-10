<script lang="ts">
  import type { ClassValue } from 'svelte/elements'
  import {
    Cascader as CascaderPrimitive,
    type CascaderColumnProps,
  } from '@hamur/ui-svelte/cascader'
  import { cascaderColumnClassName } from '../../styles/cascader.ts'
  import { cn } from '../../styles/utils.ts'

  let {
    ref = $bindable(null),
    class: className,
    ...restProps
  }: CascaderColumnProps & {
    class?: ClassValue
  } = $props()
</script>

<CascaderPrimitive.Column
  bind:ref
  data-slot="cascader-column"
  class={cn(cascaderColumnClassName, className)}
  {...restProps}
/>
