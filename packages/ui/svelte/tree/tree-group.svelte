<script lang="ts">
  import type { ClassValue } from 'svelte/elements'
  import {
    Tree as TreePrimitive,
    type TreeGroupProps,
  } from '@hamur/ui-svelte/tree'
  import { treeGroupClassName } from '../../styles/tree.ts'
  import { cn } from '../../styles/utils.ts'

  let {
    ref = $bindable(null),
    class: className,
    ...restProps
  }: TreeGroupProps & {
    ref?: HTMLElementTagNameMap['div'] | null
    class?: ClassValue
  } = $props()
</script>

<TreePrimitive.Group
  bind:ref
  data-slot="tree-group"
  class={cn(treeGroupClassName, className)}
  {...restProps}
/>
