<script lang="ts">
  import type { ClassValue } from 'svelte/elements'
  import {
    TreeSelect as TreeSelectPrimitive,
    type TreeSelectGroupProps,
  } from '@hamur/ui-svelte/tree-select'
  import { treeSelectGroupClassName } from '../../styles/tree-select.ts'
  import { cn } from '../../styles/utils.ts'

  let {
    ref = $bindable(null),
    class: className,
    ...restProps
  }: TreeSelectGroupProps & {
    ref?: HTMLElementTagNameMap['div'] | null
    class?: ClassValue
  } = $props()
</script>

<TreeSelectPrimitive.Group
  bind:ref
  data-slot="tree-select-group"
  class={cn(treeSelectGroupClassName, className)}
  {...restProps}
/>
