<script lang="ts">
  import type { HTMLAttributes } from 'svelte/elements'
  import { attachmentGroupClassName } from '../../styles/attachment.ts'
  import { cn } from '../../styles/utils.ts'

  let {
    ref = $bindable(null),
    class: className,
    children,
    ...restProps
  }: HTMLAttributes<HTMLDivElement> & { ref?: HTMLElement | null } = $props()
</script>

<div bind:this={ref} data-slot="attachment-group" class={cn(attachmentGroupClassName, className)} {...restProps}>
  {@render children?.()}
</div>
