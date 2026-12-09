<script lang="ts">
  import type { HTMLAttributes } from 'svelte/elements'
  import type { VariantProps } from 'class-variance-authority'
  import { attachmentMediaVariants } from '../../styles/attachment.ts'
  import { cn } from '../../styles/utils.ts'

  let {
    ref = $bindable(null),
    class: className,
    variant = 'icon',
    children,
    ...restProps
  }: HTMLAttributes<HTMLDivElement> & {
    ref?: HTMLElement | null
    variant?: VariantProps<typeof attachmentMediaVariants>['variant']
  } = $props()
</script>

<div
  bind:this={ref}
  data-slot="attachment-media"
  data-variant={variant}
  class={cn(attachmentMediaVariants({ variant }), className)}
  {...restProps}
>
  {@render children?.()}
</div>
