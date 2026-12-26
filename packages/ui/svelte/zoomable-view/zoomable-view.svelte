<script lang="ts">
  import type { ClassValue } from 'svelte/elements'
  import {
    ZoomableView as ZoomableViewPrimitive,
    type ZoomableViewRootProps,
  } from '@hamur/ui-svelte/zoomable-view'
  import { zoomableViewClassName } from '../../styles/zoomable-view.ts'
  import { cn } from '../../styles/utils.ts'

  let {
    ref = $bindable(null),
    class: className,
    ...restProps,
  }: ZoomableViewRootProps & {
    ref?: HTMLElementTagNameMap['div'] | null
    class?: ClassValue
  } = $props()
</script>

<ZoomableViewPrimitive.Root
  bind:ref
  data-slot="zoomable-view"
  class={cn(zoomableViewClassName, className)}
  {...restProps}
/>
