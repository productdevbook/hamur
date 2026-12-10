<script lang="ts">
  import type { ClassValue } from 'svelte/elements'
  import {
    TreeSelect as TreeSelectPrimitive,
    type TreeSelectPositionerProps,
  } from '@hamur/ui-svelte/tree-select'
  import { treeSelectPositionerClassName } from '../../styles/tree-select.ts'
  import { cn } from '../../styles/utils.ts'

  let {
    ref = $bindable(null),
    class: className,
    sideOffset = 4,
    ...restProps
  }: TreeSelectPositionerProps & {
    class?: ClassValue
  } = $props()
</script>

<TreeSelectPrimitive.Positioner
  bind:ref
  data-slot="tree-select-positioner"
  {sideOffset}
  class={cn(treeSelectPositionerClassName, className)}
  {...restProps}
/>
