<script lang="ts">
  import type { HTMLAttributes } from 'svelte/elements'
  import { attachmentContentClassName } from '../../styles/attachment.ts'
  import { cn } from '../../styles/utils.ts'

  let {
    ref = $bindable(null),
    class: className,
    children,
    ...restProps
  }: HTMLAttributes<HTMLDivElement> & { ref?: HTMLElement | null } = $props()
</script>

<div bind:this={ref} data-slot="attachment-content" class={cn(attachmentContentClassName, className)} {...restProps}>
  {@render children?.()}
</div>
