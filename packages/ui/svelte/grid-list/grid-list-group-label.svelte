<script lang="ts">
  import type { ClassValue } from 'svelte/elements'
  import {
    GridList as GridListPrimitive,
    type GridListGroupLabelProps,
  } from '@hamur/ui-svelte/grid-list'
  import { gridListGroupLabelClassName } from '../../styles/grid-list.ts'
  import { cn } from '../../styles/utils.ts'

  let {
    ref = $bindable(null),
    class: className,
    ...restProps
  }: GridListGroupLabelProps & {
    ref?: HTMLElementTagNameMap['div'] | null
    class?: ClassValue
  } = $props()
</script>

<GridListPrimitive.GroupLabel
  bind:ref
  data-slot="grid-list-group-label"
  class={cn(gridListGroupLabelClassName, className)}
  {...restProps}
/>
