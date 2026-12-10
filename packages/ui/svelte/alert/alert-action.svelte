<script lang="ts">
  import type { HTMLAttributes } from 'svelte/elements'
  import { alertActionClassName } from '../../styles/alert.ts'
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
  data-slot="alert-action"
  class={cn(alertActionClassName, className)}
  {...restProps}
>
  {@render children?.()}
</div>
