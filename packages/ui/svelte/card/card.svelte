<script lang="ts">
  import type { HTMLAttributes } from 'svelte/elements'
  import { cardClassName } from '../../styles/card.ts'
  import { cn } from '../../styles/utils.ts'

  let {
    ref = $bindable(null),
    class: className,
    size = 'default',
    children,
    ...restProps
  }: HTMLAttributes<HTMLDivElement> & {
    ref?: HTMLElement | null
    size?: 'default' | 'sm'
  } = $props()
</script>

<div
  bind:this={ref}
  data-slot="card"
  data-size={size}
  class={cn(cardClassName, className)}
  {...restProps}
>
  {@render children?.()}
</div>
