<script lang="ts">
  import type { HTMLAttributes } from 'svelte/elements'
  import { attachmentDescriptionClassName } from '../../styles/attachment.ts'
  import { cn } from '../../styles/utils.ts'

  let {
    ref = $bindable(null),
    class: className,
    children,
    ...restProps
  }: HTMLAttributes<HTMLSpanElement> & { ref?: HTMLElement | null } = $props()
</script>

<span bind:this={ref} data-slot="attachment-description" class={cn(attachmentDescriptionClassName, className)} {...restProps}>
  {@render children?.()}
</span>
