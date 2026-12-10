<script lang="ts">
  import type { ClassValue } from 'svelte/elements'
  import {
    Cascader as CascaderPrimitive,
    type CascaderTriggerProps,
  } from '@hamur/ui-svelte/cascader'
  import { cascaderTriggerClassName } from '../../styles/cascader.ts'
  import { cn } from '../../styles/utils.ts'
  import CascaderIcon from './cascader-icon.svelte'

  let {
    ref = $bindable(null),
    class: className,
    size = 'default',
    children,
    ...restProps
  }: CascaderTriggerProps & {
    class?: ClassValue
    size?: 'sm' | 'default'
  } = $props()
</script>

<CascaderPrimitive.Trigger
  bind:ref
  data-slot="cascader-trigger"
  data-size={size}
  class={cn(cascaderTriggerClassName, className)}
  {...restProps}
>
  {@render children?.()}
  <CascaderIcon />
</CascaderPrimitive.Trigger>
