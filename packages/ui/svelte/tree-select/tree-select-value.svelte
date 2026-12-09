<script lang="ts">
  import type { ClassValue } from 'svelte/elements'
  import {
    TreeSelect as TreeSelectPrimitive,
    type TreeSelectValueProps,
  } from '@hamur/ui-svelte/tree-select'
  import { treeSelectValueClassName } from '../../styles/tree-select.ts'
  import { cn } from '../../styles/utils.ts'

  let {
    ref = $bindable(null),
    class: className,
    ...restProps
  }: TreeSelectValueProps & {
    ref?: HTMLElement | null
    class?: ClassValue
  } = $props()
</script>

<TreeSelectPrimitive.Value
  bind:ref
  data-slot="tree-select-value"
  class={cn(treeSelectValueClassName, className)}
  {...restProps}
/>
