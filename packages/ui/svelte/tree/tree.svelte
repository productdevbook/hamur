<script lang="ts">
  import type { ClassValue } from 'svelte/elements'
  import {
    Tree as TreePrimitive,
    type TreeRootProps,
  } from '@hamur/ui-svelte/tree'
  import { treeClassName } from '../../styles/tree.ts'
  import { cn } from '../../styles/utils.ts'

  let {
    ref = $bindable(null),
    class: className,
    ...restProps
  }: TreeRootProps & {
    ref?: HTMLElementTagNameMap['div'] | null
    class?: ClassValue
  } = $props()
</script>

<TreePrimitive.Root
  bind:ref
  data-slot="tree"
  class={cn(treeClassName, className)}
  {...restProps}
/>
