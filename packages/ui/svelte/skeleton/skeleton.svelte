<script lang="ts" module>
  import { skeletonClassName } from '../../styles/skeleton.ts'
</script>

<script lang="ts">
  import type { HTMLAttributes } from 'svelte/elements'
  import { cn } from '../../styles/utils.ts'

  let {
    ref = $bindable(null),
    class: className,
    children,
    ...restProps
  }: HTMLAttributes<HTMLDivElement> & { ref?: HTMLElement | null } = $props()
</script>

<div bind:this={ref} data-slot="skeleton" class={cn(skeletonClassName, className)} {...restProps}>
  {@render children?.()}
</div>
