<script lang="ts">
  import type { HTMLAttributes } from 'svelte/elements'
  import { attachmentActionsClassName } from '../../styles/attachment.ts'
  import { cn } from '../../styles/utils.ts'

  let {
    ref = $bindable(null),
    class: className,
    children,
    ...restProps
  }: HTMLAttributes<HTMLDivElement> & { ref?: HTMLElement | null } = $props()
</script>

<div bind:this={ref} data-slot="attachment-actions" class={cn(attachmentActionsClassName, className)} {...restProps}>
  {@render children?.()}
</div>
