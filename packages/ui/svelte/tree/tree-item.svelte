<script lang="ts">
  import type { ClassValue } from 'svelte/elements'
  import {
    Tree as TreePrimitive,
    type TreeItemProps,
  } from '@hamur/ui-svelte/tree'
  import { treeItemClassName } from '../../styles/tree.ts'
  import { cn } from '../../styles/utils.ts'

  let {
    ref = $bindable(null),
    class: className,
    ...restProps
  }: TreeItemProps & {
    ref?: HTMLElementTagNameMap['div'] | null
    class?: ClassValue
  } = $props()
</script>

<TreePrimitive.Item
  bind:ref
  data-slot="tree-item"
  class={cn(treeItemClassName, className)}
  {...restProps}
/>
