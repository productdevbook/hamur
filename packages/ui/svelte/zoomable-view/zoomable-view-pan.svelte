<script lang="ts">
  import type { ClassValue } from 'svelte/elements'
  import type { VariantProps } from 'class-variance-authority'
  import {
    ZoomableView as ZoomableViewPrimitive,
    type ZoomableViewPanProps,
  } from '@hamur/ui-svelte/zoomable-view'
  import { zoomableViewPanClassName } from '../../styles/zoomable-view.ts'
  import { cn } from '../../styles/utils.ts'
  import { buttonVariants } from '../button'

  type ButtonVariants = VariantProps<typeof buttonVariants>

  let {
    ref = $bindable(null),
    class: className,
    variant = 'outline',
    size = 'icon-sm',
    ...restProps,
  }: ZoomableViewPanProps & {
    ref?: HTMLElementTagNameMap['button'] | null
    class?: ClassValue
  } & ButtonVariants = $props()
</script>

<ZoomableViewPrimitive.Pan
  bind:ref
  data-slot="zoomable-view-pan"
  class={cn(buttonVariants({ variant, size }), zoomableViewPanClassName, className)}
  {...restProps}
/>
