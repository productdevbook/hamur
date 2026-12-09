<script lang="ts">
  import type { ClassValue } from 'svelte/elements'
  import {
    TreeSelect as TreeSelectPrimitive,
    type TreeSelectBackdropProps,
  } from '@hamur/ui-svelte/tree-select'
  import { treeSelectBackdropClassName } from '../../styles/tree-select.ts'
  import { cn } from '../../styles/utils.ts'

  let {
    ref = $bindable(null),
    class: className,
    ...restProps
  }: TreeSelectBackdropProps & {
    class?: ClassValue
  } = $props()
</script>

<TreeSelectPrimitive.Backdrop
  bind:ref
  data-slot="tree-select-backdrop"
  class={cn(treeSelectBackdropClassName, className)}
  {...restProps}
/>
