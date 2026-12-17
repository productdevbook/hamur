<script lang="ts">
  import type { HTMLAttributes } from 'svelte/elements'
  import { popconfirmHeaderClassName } from '../../styles/popconfirm.ts'
  import { cn } from '../../styles/utils.ts'

  let {
    ref = $bindable(null),
    class: className,
    children,
    ...restProps
  }: HTMLAttributes<HTMLDivElement> & { ref?: HTMLElement | null } = $props()
</script>

<div bind:this={ref} data-slot="popconfirm-header" class={cn(popconfirmHeaderClassName, className)} {...restProps}>
  {@render children?.()}
</div>
