<script lang="ts">
  import type { HTMLAttributes } from 'svelte/elements'
  import { transferListActionsClassName } from '../../styles/transfer-list.ts'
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
  data-slot="transfer-list-actions"
  class={cn(transferListActionsClassName, className)}
  {...restProps}
>
  {@render children?.()}
</div>
