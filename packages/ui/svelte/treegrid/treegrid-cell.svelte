<script lang="ts">
  import type { ClassValue } from 'svelte/elements'
  import { Treegrid as TreegridPrimitive, type TreegridCellProps } from '@hamur/ui-svelte/treegrid'
  import { treegridCellClassName } from '../../styles/treegrid.ts'
  import { cn } from '../../styles/utils.ts'

  let {
    ref = $bindable(null),
    class: className,
    ...restProps
  }: TreegridCellProps & {
    ref?: HTMLElementTagNameMap['td'] | null
    class?: ClassValue
  } = $props()
</script>

<TreegridPrimitive.Cell
  bind:ref
  data-slot="treegrid-cell"
  class={cn(treegridCellClassName, className)}
  {...restProps}
/>
