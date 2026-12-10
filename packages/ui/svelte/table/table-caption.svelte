<script lang="ts">
  import type { HTMLAttributes } from 'svelte/elements'
  import { tableCaptionClassName } from '../../styles/table.ts'
  import { cn } from '../../styles/utils.ts'

  let {
    ref = $bindable(null),
    class: className,
    children,
    ...restProps
  }: HTMLAttributes<HTMLElement> & { ref?: HTMLElement | null } = $props()
</script>

<caption
  bind:this={ref}
  data-slot="table-caption"
  class={cn(tableCaptionClassName, className)}
  {...restProps}
>
  {@render children?.()}
</caption>
