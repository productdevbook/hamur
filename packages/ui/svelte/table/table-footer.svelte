<script lang="ts">
  import type { HTMLAttributes } from 'svelte/elements'
  import { tableFooterClassName } from '../../styles/table.ts'
  import { cn } from '../../styles/utils.ts'

  let {
    ref = $bindable(null),
    class: className,
    children,
    ...restProps
  }: HTMLAttributes<HTMLTableSectionElement> & { ref?: HTMLElement | null } = $props()
</script>

<tfoot
  bind:this={ref}
  data-slot="table-footer"
  class={cn(tableFooterClassName, className)}
  {...restProps}
>
  {@render children?.()}
</tfoot>
