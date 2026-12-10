<script lang="ts">
  import type { HTMLAttributes } from 'svelte/elements'
  import type { VariantProps } from 'class-variance-authority'
  import { alertVariants } from '../../styles/alert.ts'
  import { cn } from '../../styles/utils.ts'

  let {
    ref = $bindable(null),
    class: className,
    variant,
    children,
    ...restProps
  }: HTMLAttributes<HTMLDivElement> & {
    ref?: HTMLElement | null
    variant?: VariantProps<typeof alertVariants>['variant']
  } = $props()
</script>

<div
  bind:this={ref}
  data-slot="alert"
  role="alert"
  class={cn(alertVariants({ variant }), className)}
  {...restProps}
>
  {@render children?.()}
</div>
