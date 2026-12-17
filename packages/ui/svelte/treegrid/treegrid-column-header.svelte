<script lang="ts">
  import type { ClassValue } from 'svelte/elements'
  import { Treegrid as TreegridPrimitive, type TreegridColumnHeaderProps } from '@hamur/ui-svelte/treegrid'
  import { treegridColumnHeaderClassName } from '../../styles/treegrid.ts'
  import { cn } from '../../styles/utils.ts'

  let {
    ref = $bindable(null),
    class: className,
    ...restProps
  }: TreegridColumnHeaderProps & {
    ref?: HTMLElementTagNameMap['th'] | null
    class?: ClassValue
  } = $props()
</script>

<TreegridPrimitive.ColumnHeader
  bind:ref
  data-slot="treegrid-column-header"
  class={cn(treegridColumnHeaderClassName, className)}
  {...restProps}
/>
