<script lang="ts">
  import type { ClassValue } from 'svelte/elements'
  import {
    GridList as GridListPrimitive,
    type GridListItemProps,
  } from '@hamur/ui-svelte/grid-list'
  import { gridListItemClassName } from '../../styles/grid-list.ts'
  import { cn } from '../../styles/utils.ts'

  let {
    ref = $bindable(null),
    class: className,
    ...restProps
  }: GridListItemProps & {
    ref?: HTMLElementTagNameMap['div'] | null
    class?: ClassValue
  } = $props()
</script>

<GridListPrimitive.Item
  bind:ref
  data-slot="grid-list-item"
  class={cn(gridListItemClassName, className)}
  {...restProps}
/>
