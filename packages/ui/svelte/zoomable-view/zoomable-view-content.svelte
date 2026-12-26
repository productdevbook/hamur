<script lang="ts">
  import type { ClassValue } from 'svelte/elements'
  import {
    ZoomableView as ZoomableViewPrimitive,
    type ZoomableViewContentProps,
  } from '@hamur/ui-svelte/zoomable-view'
  import { zoomableViewContentClassName } from '../../styles/zoomable-view.ts'
  import { cn } from '../../styles/utils.ts'

  let {
    ref = $bindable(null),
    class: className,
    ...restProps,
  }: ZoomableViewContentProps & {
    ref?: HTMLElementTagNameMap['div'] | null
    class?: ClassValue
  } = $props()
</script>

<ZoomableViewPrimitive.Content
  bind:ref
  data-slot="zoomable-view-content"
  class={cn(zoomableViewContentClassName, className)}
  {...restProps}
/>
