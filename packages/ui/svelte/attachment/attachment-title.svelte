<script lang="ts">
  import type { HTMLAttributes } from 'svelte/elements'
  import { attachmentTitleClassName } from '../../styles/attachment.ts'
  import { cn } from '../../styles/utils.ts'

  let {
    ref = $bindable(null),
    class: className,
    children,
    ...restProps
  }: HTMLAttributes<HTMLSpanElement> & { ref?: HTMLElement | null } = $props()
</script>

<span bind:this={ref} data-slot="attachment-title" class={cn(attachmentTitleClassName, className)} {...restProps}>
  {@render children?.()}
</span>
