<script lang="ts">
  import type { ClassValue } from 'svelte/elements'
  import {
    TreeSelect as TreeSelectPrimitive,
    type TreeSelectItemContentProps,
  } from '@hamur/ui-svelte/tree-select'
  import { treeSelectItemContentClassName } from '../../styles/tree-select.ts'
  import { cn } from '../../styles/utils.ts'

  let {
    ref = $bindable(null),
    class: className,
    ...restProps
  }: TreeSelectItemContentProps & {
    ref?: HTMLElementTagNameMap['div'] | null
    class?: ClassValue
  } = $props()
</script>

<TreeSelectPrimitive.ItemContent
  bind:ref
  data-slot="tree-select-item-content"
  class={cn(treeSelectItemContentClassName, className)}
  {...restProps}
/>
