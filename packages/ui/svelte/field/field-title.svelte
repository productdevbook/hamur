<script lang="ts">
  import type { HTMLAttributes } from 'svelte/elements'
  import { fieldTitleClassName } from '../../styles/field.ts'
  import { cn } from '../../styles/utils.ts'

  let {
    ref = $bindable(null),
    class: className,
    children,
    ...restProps
  }: HTMLAttributes<HTMLDivElement> & { ref?: HTMLElement | null } = $props()
</script>

<div bind:this={ref} data-slot="field-label" class={cn(fieldTitleClassName, className)} {...restProps}>
  {@render children?.()}
</div>
