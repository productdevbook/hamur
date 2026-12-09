<script lang="ts">
  import type { HTMLAttributes } from 'svelte/elements'
  import { tableBodyClassName } from '../../styles/table.ts'
  import { cn } from '../../styles/utils.ts'

  let {
    ref = $bindable(null),
    class: className,
    children,
    ...restProps
  }: HTMLAttributes<HTMLTableSectionElement> & { ref?: HTMLElement | null } = $props()
</script>

<tbody
  bind:this={ref}
  data-slot="table-body"
  class={cn(tableBodyClassName, className)}
  {...restProps}
>
  {@render children?.()}
</tbody>
