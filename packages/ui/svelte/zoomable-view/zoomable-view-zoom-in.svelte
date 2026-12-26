<script lang="ts">
  import type { ClassValue } from 'svelte/elements'
  import type { VariantProps } from 'class-variance-authority'
  import {
    ZoomableView as ZoomableViewPrimitive,
    type ZoomableViewZoomInProps,
  } from '@hamur/ui-svelte/zoomable-view'
  import { zoomableViewZoomInClassName } from '../../styles/zoomable-view.ts'
  import { cn } from '../../styles/utils.ts'
  import { buttonVariants } from '../button'

  type ButtonVariants = VariantProps<typeof buttonVariants>

  let {
    ref = $bindable(null),
    class: className,
    variant = 'outline',
    size = 'icon-sm',
    ...restProps,
  }: ZoomableViewZoomInProps & {
    ref?: HTMLElementTagNameMap['button'] | null
    class?: ClassValue
  } & ButtonVariants = $props()
</script>

<ZoomableViewPrimitive.ZoomIn
  bind:ref
  data-slot="zoomable-view-zoom-in"
  class={cn(buttonVariants({ variant, size }), zoomableViewZoomInClassName, className)}
  {...restProps}
/>
