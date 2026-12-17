<script lang="ts">
  import type { ClassValue } from 'svelte/elements'
  import { Treegrid as TreegridPrimitive, type TreegridRowHeaderProps } from '@hamur/ui-svelte/treegrid'
  import { treegridRowHeaderClassName } from '../../styles/treegrid.ts'
  import { cn } from '../../styles/utils.ts'

  let {
    ref = $bindable(null),
    class: className,
    ...restProps
  }: TreegridRowHeaderProps & {
    ref?: HTMLElementTagNameMap['th'] | null
    class?: ClassValue
  } = $props()
</script>

<TreegridPrimitive.RowHeader
  bind:ref
  data-slot="treegrid-row-header"
  class={cn(treegridRowHeaderClassName, className)}
  {...restProps}
/>
