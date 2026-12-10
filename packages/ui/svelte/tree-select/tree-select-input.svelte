<script lang="ts">
  import type { ClassValue } from 'svelte/elements'
  import {
    TreeSelect as TreeSelectPrimitive,
    type TreeSelectInputProps,
  } from '@hamur/ui-svelte/tree-select'
  import { treeSelectInputClassName } from '../../styles/tree-select.ts'
  import { cn } from '../../styles/utils.ts'

  let {
    ref = $bindable(null),
    class: className,
    ...restProps
  }: TreeSelectInputProps & {
    class?: ClassValue
  } = $props()
</script>

<TreeSelectPrimitive.Input
  bind:ref
  data-slot="tree-select-input"
  class={cn(treeSelectInputClassName, className)}
  {...restProps}
/>
