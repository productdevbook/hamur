<script lang="ts">
  import type { ClassValue } from 'svelte/elements'
  import {
    Tree as TreePrimitive,
    type TreeItemTextProps,
  } from '@hamur/ui-svelte/tree'
  import { treeItemTextClassName } from '../../styles/tree.ts'
  import { cn } from '../../styles/utils.ts'

  let {
    ref = $bindable(null),
    class: className,
    ...restProps
  }: TreeItemTextProps & {
    ref?: HTMLElementTagNameMap['span'] | null
    class?: ClassValue
  } = $props()
</script>

<TreePrimitive.ItemText
  bind:ref
  data-slot="tree-item-text"
  class={cn(treeItemTextClassName, className)}
  {...restProps}
/>
