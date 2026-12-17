<script lang="ts">
  import type { ClassValue } from 'svelte/elements'
  import { Treegrid as TreegridPrimitive, type TreegridFooterProps } from '@hamur/ui-svelte/treegrid'
  import { treegridFooterClassName } from '../../styles/treegrid.ts'
  import { cn } from '../../styles/utils.ts'

  let {
    ref = $bindable(null),
    class: className,
    ...restProps
  }: TreegridFooterProps & {
    ref?: HTMLElementTagNameMap['tfoot'] | null
    class?: ClassValue
  } = $props()
</script>

<TreegridPrimitive.Footer
  bind:ref
  data-slot="treegrid-footer"
  class={cn(treegridFooterClassName, className)}
  {...restProps}
/>
