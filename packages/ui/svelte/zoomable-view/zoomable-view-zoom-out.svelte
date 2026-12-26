<script lang="ts">
  import type { ClassValue } from 'svelte/elements'
  import type { VariantProps } from 'class-variance-authority'
  import {
    ZoomableView as ZoomableViewPrimitive,
    type ZoomableViewZoomOutProps,
  } from '@hamur/ui-svelte/zoomable-view'
  import { zoomableViewZoomOutClassName } from '../../styles/zoomable-view.ts'
  import { cn } from '../../styles/utils.ts'
  import { buttonVariants } from '../button'

  type ButtonVariants = VariantProps<typeof buttonVariants>

  let {
    ref = $bindable(null),
    class: className,
    variant = 'outline',
    size = 'icon-sm',
    ...restProps,
  }: ZoomableViewZoomOutProps & {
    ref?: HTMLElementTagNameMap['button'] | null
    class?: ClassValue
  } & ButtonVariants = $props()
</script>

<ZoomableViewPrimitive.ZoomOut
  bind:ref
  data-slot="zoomable-view-zoom-out"
  class={cn(buttonVariants({ variant, size }), zoomableViewZoomOutClassName, className)}
  {...restProps}
/>
