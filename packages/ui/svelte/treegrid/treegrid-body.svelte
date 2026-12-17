<script lang="ts">
  import type { ClassValue } from 'svelte/elements'
  import { Treegrid as TreegridPrimitive, type TreegridBodyProps } from '@hamur/ui-svelte/treegrid'
  import { treegridBodyClassName } from '../../styles/treegrid.ts'
  import { cn } from '../../styles/utils.ts'

  let {
    ref = $bindable(null),
    class: className,
    ...restProps
  }: TreegridBodyProps & {
    ref?: HTMLElementTagNameMap['tbody'] | null
    class?: ClassValue
  } = $props()
</script>

<TreegridPrimitive.Body
  bind:ref
  data-slot="treegrid-body"
  class={cn(treegridBodyClassName, className)}
  {...restProps}
/>
