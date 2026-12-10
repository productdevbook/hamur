<script lang="ts">
  import type { ClassValue } from 'svelte/elements'
  import {
    ScrollArea as ScrollAreaPrimitive,
    type ScrollAreaRootProps,
  } from '@hamur/ui-svelte/scroll-area'
  import { scrollAreaClassName, scrollAreaViewportClassName } from '../../styles/scroll-area.ts'
  import { cn } from '../../styles/utils.ts'
  import ScrollBar from './scroll-area-scrollbar.svelte'

  // The root renders the viewport around its children, a vertical scrollbar and the corner, as in
  // base-vega; a horizontal `ScrollBar` is added as a child.
  let {
    ref = $bindable(null),
    class: className,
    children,
    ...restProps
  }: ScrollAreaRootProps & { class?: ClassValue } = $props()
</script>

<ScrollAreaPrimitive.Root
  bind:ref
  data-slot="scroll-area"
  class={cn(scrollAreaClassName, className)}
  {...restProps}
>
  <ScrollAreaPrimitive.Viewport
    data-slot="scroll-area-viewport"
    class={scrollAreaViewportClassName}
  >
    {@render children?.()}
  </ScrollAreaPrimitive.Viewport>
  <ScrollBar />
  <ScrollAreaPrimitive.Corner />
</ScrollAreaPrimitive.Root>
