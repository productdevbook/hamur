<script lang="ts">
  import type { ClassValue } from 'svelte/elements'
  import {
    TreeSelect as TreeSelectPrimitive,
    type TreeSelectItemProps,
  } from '@hamur/ui-svelte/tree-select'
  import { treeSelectItemClassName } from '../../styles/tree-select.ts'
  import { cn } from '../../styles/utils.ts'

  let {
    ref = $bindable(null),
    class: className,
    ...restProps
  }: TreeSelectItemProps & {
    ref?: HTMLElementTagNameMap['div'] | null
    class?: ClassValue
  } = $props()
</script>

<TreeSelectPrimitive.Item
  bind:ref
  data-slot="tree-select-item"
  class={cn(treeSelectItemClassName, className)}
  {...restProps}
/>
