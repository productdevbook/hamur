<script lang="ts" module>
  import { aspectRatioClassName } from '../../styles/aspect-ratio.ts'
</script>

<script lang="ts">
  import type { HTMLAttributes } from 'svelte/elements'
  import { cn } from '../../styles/utils.ts'

  let {
    ref = $bindable(null),
    class: className,
    ratio,
    children,
    ...restProps
  }: HTMLAttributes<HTMLDivElement> & { ref?: HTMLElement | null; ratio: number } = $props()
</script>

<div
  bind:this={ref}
  data-slot="aspect-ratio"
  style:--ratio={ratio}
  class={cn(aspectRatioClassName, className)}
  {...restProps}
>
  {@render children?.()}
</div>
