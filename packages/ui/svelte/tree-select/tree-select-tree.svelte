<script lang="ts">
  import type { ClassValue } from 'svelte/elements'
  import {
    TreeSelect as TreeSelectPrimitive,
    type TreeSelectTreeProps,
  } from '@hamur/ui-svelte/tree-select'
  import { treeSelectTreeClassName } from '../../styles/tree-select.ts'
  import { cn } from '../../styles/utils.ts'

  let {
    ref = $bindable(null),
    class: className,
    ...restProps
  }: TreeSelectTreeProps & {
    class?: ClassValue
  } = $props()
</script>

<TreeSelectPrimitive.Tree
  bind:ref
  data-slot="tree-select-tree"
  class={cn(treeSelectTreeClassName, className)}
  {...restProps}
/>
