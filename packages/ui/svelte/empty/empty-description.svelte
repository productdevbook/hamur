<script lang="ts">
  import type { HTMLAttributes } from 'svelte/elements'
  import { emptyDescriptionClassName } from '../../styles/empty.ts'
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
  data-slot="empty-description"
  class={cn(emptyDescriptionClassName, className)}
  {...restProps}
>
  {@render children?.()}
</div>
