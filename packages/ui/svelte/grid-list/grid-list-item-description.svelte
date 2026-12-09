<script lang="ts">
  import type { ClassValue } from 'svelte/elements'
  import {
    GridList as GridListPrimitive,
    type GridListItemDescriptionProps,
  } from '@hamur/ui-svelte/grid-list'
  import { gridListItemDescriptionClassName } from '../../styles/grid-list.ts'
  import { cn } from '../../styles/utils.ts'

  let {
    ref = $bindable(null),
    class: className,
    ...restProps
  }: GridListItemDescriptionProps & {
    ref?: HTMLElementTagNameMap['span'] | null
    class?: ClassValue
  } = $props()
</script>

<GridListPrimitive.ItemDescription
  bind:ref
  data-slot="grid-list-item-description"
  class={cn(gridListItemDescriptionClassName, className)}
  {...restProps}
/>
