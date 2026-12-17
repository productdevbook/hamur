<script lang="ts">
  import type { ClassValue } from 'svelte/elements'
  import { Treegrid as TreegridPrimitive, type TreegridHeaderProps } from '@hamur/ui-svelte/treegrid'
  import { treegridHeaderClassName } from '../../styles/treegrid.ts'
  import { cn } from '../../styles/utils.ts'

  let {
    ref = $bindable(null),
    class: className,
    ...restProps
  }: TreegridHeaderProps & {
    ref?: HTMLElementTagNameMap['thead'] | null
    class?: ClassValue
  } = $props()
</script>

<TreegridPrimitive.Header
  bind:ref
  data-slot="treegrid-header"
  class={cn(treegridHeaderClassName, className)}
  {...restProps}
/>
