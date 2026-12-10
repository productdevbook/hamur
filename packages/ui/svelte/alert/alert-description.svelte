<script lang="ts">
  import type { HTMLAttributes } from 'svelte/elements'
  import { alertDescriptionClassName } from '../../styles/alert.ts'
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
  data-slot="alert-description"
  class={cn(alertDescriptionClassName, className)}
  {...restProps}
>
  {@render children?.()}
</div>
