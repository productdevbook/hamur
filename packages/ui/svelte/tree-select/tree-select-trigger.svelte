<script lang="ts">
  import type { ClassValue } from 'svelte/elements'
  import {
    TreeSelect as TreeSelectPrimitive,
    type TreeSelectTriggerProps,
  } from '@hamur/ui-svelte/tree-select'
  import { treeSelectTriggerClassName } from '../../styles/tree-select.ts'
  import { cn } from '../../styles/utils.ts'
  import TreeSelectIcon from './tree-select-icon.svelte'

  let {
    ref = $bindable(null),
    class: className,
    size = 'default',
    children,
    ...restProps
  }: TreeSelectTriggerProps & {
    class?: ClassValue
    size?: 'sm' | 'default'
  } = $props()
</script>

<TreeSelectPrimitive.Trigger
  bind:ref
  data-slot="tree-select-trigger"
  data-size={size}
  class={cn(treeSelectTriggerClassName, className)}
  {...restProps}
>
  {@render children?.()}
  <TreeSelectIcon />
</TreeSelectPrimitive.Trigger>
