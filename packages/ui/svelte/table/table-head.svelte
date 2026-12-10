<script lang="ts">
  import type { HTMLThAttributes } from 'svelte/elements'
  import { tableHeadClassName } from '../../styles/table.ts'
  import { cn } from '../../styles/utils.ts'

  let {
    ref = $bindable(null),
    class: className,
    children,
    ...restProps
  }: HTMLThAttributes & { ref?: HTMLElement | null } = $props()
</script>

<th
  bind:this={ref}
  data-slot="table-head"
  class={cn(tableHeadClassName, className)}
  {...restProps}
>
  {@render children?.()}
</th>
