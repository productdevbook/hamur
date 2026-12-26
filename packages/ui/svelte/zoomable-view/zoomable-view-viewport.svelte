<script lang="ts">
  import type { ClassValue } from 'svelte/elements'
  import {
    ZoomableView as ZoomableViewPrimitive,
    type ZoomableViewViewportProps,
  } from '@hamur/ui-svelte/zoomable-view'
  import { zoomableViewViewportClassName } from '../../styles/zoomable-view.ts'
  import { cn } from '../../styles/utils.ts'

  let {
    ref = $bindable(null),
    class: className,
    ...restProps,
  }: ZoomableViewViewportProps & {
    ref?: HTMLElementTagNameMap['div'] | null
    class?: ClassValue
  } = $props()
</script>

<ZoomableViewPrimitive.Viewport
  bind:ref
  data-slot="zoomable-view-viewport"
  class={cn(zoomableViewViewportClassName, className)}
  {...restProps}
/>
