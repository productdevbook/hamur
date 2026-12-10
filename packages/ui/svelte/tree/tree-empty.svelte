<script lang="ts">
  import type { ClassValue } from 'svelte/elements'
  import {
    Tree as TreePrimitive,
    type TreeEmptyProps,
  } from '@hamur/ui-svelte/tree'
  import { treeEmptyClassName } from '../../styles/tree.ts'
  import { cn } from '../../styles/utils.ts'

  let {
    ref = $bindable(null),
    class: className,
    ...restProps
  }: TreeEmptyProps & {
    ref?: HTMLElementTagNameMap['div'] | null
    class?: ClassValue
  } = $props()
</script>

<TreePrimitive.Empty
  bind:ref
  data-slot="tree-empty"
  class={cn(treeEmptyClassName, className)}
  {...restProps}
/>
