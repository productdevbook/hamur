<script lang="ts">
  import type { HTMLAttributes } from 'svelte/elements'
  import { formItemClassName } from '../../styles/form.ts'
  import { cn } from '../../styles/utils.ts'

  let {
    ref = $bindable(null),
    class: className,
    children,
    ...restProps
  }: HTMLAttributes<HTMLDivElement> & { ref?: HTMLElement | null } = $props()
</script>

<div bind:this={ref} data-slot="form-item" class={cn(formItemClassName, className)} {...restProps}>
  {@render children?.()}
</div>
