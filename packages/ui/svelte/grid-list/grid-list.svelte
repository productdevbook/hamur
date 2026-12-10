<script lang="ts">
  import type { ClassValue } from 'svelte/elements'
  import {
    GridList as GridListPrimitive,
    type GridListRootProps,
  } from '@hamur/ui-svelte/grid-list'
  import { gridListClassName } from '../../styles/grid-list.ts'
  import { cn } from '../../styles/utils.ts'

  let {
    ref = $bindable(null),
    class: className,
    ...restProps
  }: GridListRootProps & {
    ref?: HTMLElementTagNameMap['div'] | null
    class?: ClassValue
  } = $props()
</script>

<GridListPrimitive.Root
  bind:ref
  data-slot="grid-list"
  class={cn(gridListClassName, className)}
  {...restProps}
/>
