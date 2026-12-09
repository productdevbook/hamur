<script lang="ts">
  import type { HTMLAttributes } from 'svelte/elements'
  import type { VariantProps } from 'class-variance-authority'
  import { emptyMediaVariants } from '../../styles/empty.ts'
  import { cn } from '../../styles/utils.ts'

  let {
    ref = $bindable(null),
    class: className,
    variant = 'default',
    children,
    ...restProps
  }: HTMLAttributes<HTMLDivElement> & {
    ref?: HTMLElement | null
    variant?: VariantProps<typeof emptyMediaVariants>['variant']
  } = $props()
</script>

<!-- shadcn's slot for EmptyMedia is `empty-icon`. -->
<div
  bind:this={ref}
  data-slot="empty-icon"
  data-variant={variant}
  class={cn(emptyMediaVariants({ variant, className }))}
  {...restProps}
>
  {@render children?.()}
</div>
