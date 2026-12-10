<script lang="ts">
  import type { ClassValue } from 'svelte/elements'
  import {
    GridList as GridListPrimitive,
    type GridListEmptyProps,
  } from '@hamur/ui-svelte/grid-list'
  import { gridListEmptyClassName } from '../../styles/grid-list.ts'
  import { cn } from '../../styles/utils.ts'

  let {
    ref = $bindable(null),
    class: className,
    ...restProps
  }: GridListEmptyProps & {
    ref?: HTMLElementTagNameMap['div'] | null
    class?: ClassValue
  } = $props()
</script>

<GridListPrimitive.Empty
  bind:ref
  data-slot="grid-list-empty"
  class={cn(gridListEmptyClassName, className)}
  {...restProps}
/>
