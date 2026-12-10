<script lang="ts">
  import type { ClassValue } from 'svelte/elements'
  import {
    GridList as GridListPrimitive,
    type GridListGroupProps,
  } from '@hamur/ui-svelte/grid-list'
  import { gridListGroupClassName } from '../../styles/grid-list.ts'
  import { cn } from '../../styles/utils.ts'

  let {
    ref = $bindable(null),
    class: className,
    ...restProps
  }: GridListGroupProps & {
    ref?: HTMLElementTagNameMap['div'] | null
    class?: ClassValue
  } = $props()
</script>

<GridListPrimitive.Group
  bind:ref
  data-slot="grid-list-group"
  class={cn(gridListGroupClassName, className)}
  {...restProps}
/>
