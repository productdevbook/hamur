<script lang="ts">
  import type { HTMLAttributes } from 'svelte/elements'
  import type { VariantProps } from 'class-variance-authority'
  import { attachmentVariants } from '../../styles/attachment.ts'
  import { cn } from '../../styles/utils.ts'

  type Variants = VariantProps<typeof attachmentVariants>

  let {
    ref = $bindable(null),
    class: className,
    state = 'done',
    size = 'default',
    orientation = 'horizontal',
    children,
    ...restProps
  }: HTMLAttributes<HTMLDivElement> & {
    ref?: HTMLElement | null
    state?: 'idle' | 'uploading' | 'processing' | 'error' | 'done'
    size?: Variants['size']
    orientation?: Variants['orientation']
  } = $props()
</script>

<div
  bind:this={ref}
  data-slot="attachment"
  data-state={state}
  data-size={size}
  data-orientation={orientation}
  class={cn(attachmentVariants({ size, orientation }), className)}
  {...restProps}
>
  {@render children?.()}
</div>
