<script lang="ts">
  import type { ClassValue } from 'svelte/elements'
  import {
    GridList as GridListPrimitive,
    type GridListItemTextProps,
  } from '@hamur/ui-svelte/grid-list'
  import { gridListItemTextClassName } from '../../styles/grid-list.ts'
  import { cn } from '../../styles/utils.ts'

  let {
    ref = $bindable(null),
    class: className,
    ...restProps
  }: GridListItemTextProps & {
    ref?: HTMLElementTagNameMap['span'] | null
    class?: ClassValue
  } = $props()
</script>

<GridListPrimitive.ItemText
  bind:ref
  data-slot="grid-list-item-text"
  class={cn(gridListItemTextClassName, className)}
  {...restProps}
/>
