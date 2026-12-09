<script lang="ts">
  import type { HTMLAttributes } from 'svelte/elements'
  import { fieldGroupClassName } from '../../styles/field.ts'
  import { cn } from '../../styles/utils.ts'

  let {
    ref = $bindable(null),
    class: className,
    children,
    ...restProps
  }: HTMLAttributes<HTMLDivElement> & { ref?: HTMLElement | null } = $props()
</script>

<div bind:this={ref} data-slot="field-group" class={cn(fieldGroupClassName, className)} {...restProps}>
  {@render children?.()}
</div>
