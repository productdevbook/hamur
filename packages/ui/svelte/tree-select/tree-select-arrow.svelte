<script lang="ts">
  import type { ClassValue } from 'svelte/elements'
  import {
    TreeSelect as TreeSelectPrimitive,
    type TreeSelectArrowProps,
  } from '@hamur/ui-svelte/tree-select'
  import { treeSelectArrowClassName } from '../../styles/tree-select.ts'
  import { cn } from '../../styles/utils.ts'

  let {
    ref = $bindable(null),
    class: className,
    ...restProps
  }: TreeSelectArrowProps & {
    class?: ClassValue
  } = $props()
</script>

<TreeSelectPrimitive.Arrow
  bind:ref
  data-slot="tree-select-arrow"
  class={cn(treeSelectArrowClassName, className)}
  {...restProps}
/>
