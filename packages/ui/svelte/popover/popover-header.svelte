<script lang="ts">
  import type { HTMLAttributes } from 'svelte/elements'
  import { popoverHeaderClassName } from '../../styles/popover.ts'
  import { cn } from '../../styles/utils.ts'

  let {
    ref = $bindable(null),
    class: className,
    children,
    ...restProps
  }: HTMLAttributes<HTMLDivElement> & { ref?: HTMLElement | null } = $props()
</script>

<div
  bind:this={ref}
  data-slot="popover-header"
  class={cn(popoverHeaderClassName, className)}
  {...restProps}
>
  {@render children?.()}
</div>
