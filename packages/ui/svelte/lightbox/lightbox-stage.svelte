<script lang="ts">
  import type { ClassValue, HTMLAttributes } from 'svelte/elements'
  import { lightboxStageClassName } from '../../styles/lightbox.ts'
  import { cn } from '../../styles/utils.ts'

  let {
    ref = $bindable(null),
    class: className,
    children,
    ...restProps
  }: Omit<HTMLAttributes<HTMLDivElement>, 'class'> & {
    ref?: HTMLDivElement | null
    class?: ClassValue
  } = $props()
</script>

<div bind:this={ref} data-slot="lightbox-stage" class={cn(lightboxStageClassName, className)} {...restProps}>
  {@render children?.()}
</div>
