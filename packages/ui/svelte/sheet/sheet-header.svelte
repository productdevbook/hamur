<script lang="ts">
  import type { HTMLAttributes } from 'svelte/elements'
  import { sheetHeaderClassName } from '../../styles/sheet.ts'
  import { cn } from '../../styles/utils.ts'

  let {
    ref = $bindable(null),
    class: className,
    children,
    ...restProps
  }: HTMLAttributes<HTMLDivElement> & { ref?: HTMLElement | null } = $props()
</script>

<div bind:this={ref} data-slot="sheet-header" class={cn(sheetHeaderClassName, className)} {...restProps}>
  {@render children?.()}
</div>
