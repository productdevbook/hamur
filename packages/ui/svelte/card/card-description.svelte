<script lang="ts">
  import type { HTMLAttributes } from 'svelte/elements'
  import { cardDescriptionClassName } from '../../styles/card.ts'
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
  data-slot="card-description"
  class={cn(cardDescriptionClassName, className)}
  {...restProps}
>
  {@render children?.()}
</div>
