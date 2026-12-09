<script lang="ts">
  import type { ClassValue } from 'svelte/elements'
  import { Marquee as MarqueePrimitive, type MarqueeViewportProps } from '@hamur/ui-svelte/marquee'
  import { marqueeViewportClassName } from '../../styles/marquee.ts'
  import { cn } from '../../styles/utils.ts'

  let {
    ref = $bindable(null),
    class: className,
    ...restProps
  }: MarqueeViewportProps & { class?: ClassValue; ref?: HTMLElementTagNameMap['div'] | null } = $props()
</script>

<MarqueePrimitive.Viewport
  bind:ref
  data-slot="marquee-viewport"
  class={cn(marqueeViewportClassName, className)}
  {...restProps}
/>
