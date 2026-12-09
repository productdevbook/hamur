<script lang="ts">
  import type { ClassValue } from 'svelte/elements'
  import {
    TreeSelect as TreeSelectPrimitive,
    type TreeSelectEmptyProps,
  } from '@hamur/ui-svelte/tree-select'
  import { treeSelectEmptyClassName } from '../../styles/tree-select.ts'
  import { cn } from '../../styles/utils.ts'

  let {
    ref = $bindable(null),
    class: className,
    ...restProps
  }: TreeSelectEmptyProps & {
    class?: ClassValue
  } = $props()
</script>

<TreeSelectPrimitive.Empty
  bind:ref
  data-slot="tree-select-empty"
  class={cn(treeSelectEmptyClassName, className)}
  {...restProps}
/>
