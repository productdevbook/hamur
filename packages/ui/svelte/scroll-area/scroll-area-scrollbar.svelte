<script lang="ts">
  import type { ClassValue } from 'svelte/elements'
  import {
    ScrollArea as ScrollAreaPrimitive,
    type ScrollAreaScrollbarProps,
  } from '@hamur/ui-svelte/scroll-area'
  import {
    scrollAreaScrollbarClassName,
    scrollAreaThumbClassName,
  } from '../../styles/scroll-area.ts'
  import { cn } from '../../styles/utils.ts'

  let {
    ref = $bindable(null),
    class: className,
    orientation = 'vertical',
    ...restProps
  }: ScrollAreaScrollbarProps & { class?: ClassValue } = $props()
</script>

<ScrollAreaPrimitive.Scrollbar
  bind:ref
  data-slot="scroll-area-scrollbar"
  data-orientation={orientation}
  {orientation}
  class={cn(scrollAreaScrollbarClassName, className)}
  {...restProps}
>
  <ScrollAreaPrimitive.Thumb data-slot="scroll-area-thumb" class={scrollAreaThumbClassName} />
</ScrollAreaPrimitive.Scrollbar>
