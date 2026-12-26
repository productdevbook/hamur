<script lang="ts">
  import type { ClassValue } from 'svelte/elements'
  import {
    ZoomableView as ZoomableViewPrimitive,
    type ZoomableViewValueProps,
  } from '@hamur/ui-svelte/zoomable-view'
  import { zoomableViewValueClassName } from '../../styles/zoomable-view.ts'
  import { cn } from '../../styles/utils.ts'

  let {
    ref = $bindable(null),
    class: className,
    ...restProps,
  }: ZoomableViewValueProps & {
    ref?: HTMLElementTagNameMap['span'] | null
    class?: ClassValue
  } = $props()
</script>

<ZoomableViewPrimitive.Value
  bind:ref
  data-slot="zoomable-view-value"
  class={cn(zoomableViewValueClassName, className)}
  {...restProps}
/>
