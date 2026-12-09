<script lang="ts">
  import type { ClassValue } from 'svelte/elements'
  import {
    Tree as TreePrimitive,
    type TreeItemContentProps,
  } from '@hamur/ui-svelte/tree'
  import { treeItemContentClassName } from '../../styles/tree.ts'
  import { cn } from '../../styles/utils.ts'

  let {
    ref = $bindable(null),
    class: className,
    ...restProps
  }: TreeItemContentProps & {
    ref?: HTMLElementTagNameMap['div'] | null
    class?: ClassValue
  } = $props()
</script>

<TreePrimitive.ItemContent
  bind:ref
  data-slot="tree-item-content"
  class={cn(treeItemContentClassName, className)}
  {...restProps}
/>
