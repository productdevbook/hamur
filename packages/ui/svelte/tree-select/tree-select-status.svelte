<script lang="ts">
  import type { ClassValue } from 'svelte/elements'
  import {
    TreeSelect as TreeSelectPrimitive,
    type TreeSelectStatusProps,
  } from '@hamur/ui-svelte/tree-select'
  import { treeSelectStatusClassName } from '../../styles/tree-select.ts'
  import { cn } from '../../styles/utils.ts'

  let {
    ref = $bindable(null),
    class: className,
    ...restProps
  }: TreeSelectStatusProps & {
    class?: ClassValue
  } = $props()
</script>

<TreeSelectPrimitive.Status
  bind:ref
  data-slot="tree-select-status"
  class={cn(treeSelectStatusClassName, className)}
  {...restProps}
/>
