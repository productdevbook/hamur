<script lang="ts">
  import type { HTMLAttributes } from 'svelte/elements'
  import { fieldContentClassName } from '../../styles/field.ts'
  import { cn } from '../../styles/utils.ts'

  let {
    ref = $bindable(null),
    class: className,
    children,
    ...restProps
  }: HTMLAttributes<HTMLDivElement> & { ref?: HTMLElement | null } = $props()
</script>

<div bind:this={ref} data-slot="field-content" class={cn(fieldContentClassName, className)} {...restProps}>
  {@render children?.()}
</div>
