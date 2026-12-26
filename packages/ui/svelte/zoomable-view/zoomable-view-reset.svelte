<script lang="ts">
  import type { ClassValue } from 'svelte/elements'
  import type { VariantProps } from 'class-variance-authority'
  import {
    ZoomableView as ZoomableViewPrimitive,
    type ZoomableViewResetProps,
  } from '@hamur/ui-svelte/zoomable-view'
  import { zoomableViewResetClassName } from '../../styles/zoomable-view.ts'
  import { cn } from '../../styles/utils.ts'
  import { buttonVariants } from '../button'

  type ButtonVariants = VariantProps<typeof buttonVariants>

  let {
    ref = $bindable(null),
    class: className,
    variant = 'outline',
    size = 'sm',
    ...restProps,
  }: ZoomableViewResetProps & {
    ref?: HTMLElementTagNameMap['button'] | null
    class?: ClassValue
  } & ButtonVariants = $props()
</script>

<ZoomableViewPrimitive.Reset
  bind:ref
  data-slot="zoomable-view-reset"
  class={cn(buttonVariants({ variant, size }), zoomableViewResetClassName, className)}
  {...restProps}
/>
