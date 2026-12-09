<script lang="ts">
  import type { ClassValue } from 'svelte/elements'
  import {
    GridList as GridListPrimitive,
    type GridListItemContentProps,
  } from '@hamur/ui-svelte/grid-list'
  import { gridListItemContentClassName } from '../../styles/grid-list.ts'
  import { cn } from '../../styles/utils.ts'

  let {
    ref = $bindable(null),
    class: className,
    ...restProps
  }: GridListItemContentProps & {
    ref?: HTMLElementTagNameMap['div'] | null
    class?: ClassValue
  } = $props()
</script>

<GridListPrimitive.ItemContent
  bind:ref
  data-slot="grid-list-item-content"
  class={cn(gridListItemContentClassName, className)}
  {...restProps}
/>
