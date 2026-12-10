<script lang="ts">
  import type { ClassValue } from 'svelte/elements'
  import {
    Cascader as CascaderPrimitive,
    type CascaderEmptyProps,
  } from '@hamur/ui-svelte/cascader'
  import { cascaderEmptyClassName } from '../../styles/cascader.ts'
  import { cn } from '../../styles/utils.ts'

  let {
    ref = $bindable(null),
    class: className,
    ...restProps
  }: CascaderEmptyProps & {
    class?: ClassValue
  } = $props()
</script>

<CascaderPrimitive.Empty
  bind:ref
  data-slot="cascader-empty"
  class={cn(cascaderEmptyClassName, className)}
  {...restProps}
/>
