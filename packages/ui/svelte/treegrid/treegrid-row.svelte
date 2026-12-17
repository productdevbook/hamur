<script lang="ts">
  import type { ClassValue } from 'svelte/elements'
  import { Treegrid as TreegridPrimitive, type TreegridRowProps } from '@hamur/ui-svelte/treegrid'
  import { treegridRowClassName } from '../../styles/treegrid.ts'
  import { cn } from '../../styles/utils.ts'

  let {
    ref = $bindable(null),
    class: className,
    ...restProps
  }: TreegridRowProps & {
    ref?: HTMLElementTagNameMap['tr'] | null
    class?: ClassValue
  } = $props()
</script>

<TreegridPrimitive.Row
  bind:ref
  data-slot="treegrid-row"
  class={cn(treegridRowClassName, className)}
  {...restProps}
/>
