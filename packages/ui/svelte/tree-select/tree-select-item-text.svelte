<script lang="ts">
  import type { ClassValue } from 'svelte/elements'
  import {
    TreeSelect as TreeSelectPrimitive,
    type TreeSelectItemTextProps,
  } from '@hamur/ui-svelte/tree-select'
  import { treeSelectItemTextClassName } from '../../styles/tree-select.ts'
  import { cn } from '../../styles/utils.ts'

  let {
    ref = $bindable(null),
    class: className,
    ...restProps
  }: TreeSelectItemTextProps & {
    class?: ClassValue
  } = $props()
</script>

<TreeSelectPrimitive.ItemText
  bind:ref
  data-slot="tree-select-item-text"
  class={cn(treeSelectItemTextClassName, className)}
  {...restProps}
/>
