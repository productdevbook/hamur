<script lang="ts">
  import type { HTMLAttributes } from 'svelte/elements'
  import { itemActionsClassName } from '../../styles/item.ts'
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
  data-slot="item-actions"
  class={cn(itemActionsClassName, className)}
  {...restProps}
>
  {@render children?.()}
</div>
