<script lang="ts">
  import type { ClassValue } from 'svelte/elements'
  import { Treegrid as TreegridPrimitive, type TreegridSortTriggerProps } from '@hamur/ui-svelte/treegrid'
  import { buttonVariants } from '../button'
  import { treegridSortTriggerClassName } from '../../styles/treegrid.ts'
  import { cn } from '../../styles/utils.ts'
  import TreegridSortIndicator from './treegrid-sort-indicator.svelte'

  let {
    ref = $bindable(null),
    class: className,
    children,
    ...restProps
  }: TreegridSortTriggerProps & {
    ref?: HTMLElementTagNameMap['button'] | null
    class?: ClassValue
  } = $props()
</script>

<TreegridPrimitive.SortTrigger
  bind:ref
  data-slot="treegrid-sort-trigger"
  class={cn(buttonVariants({ variant: 'ghost', size: 'sm' }), treegridSortTriggerClassName, className)}
  {...restProps}
>
  {@render children?.()}
  <TreegridSortIndicator />
</TreegridPrimitive.SortTrigger>
