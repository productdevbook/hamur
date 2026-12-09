<script lang="ts">
  import type { ClassValue } from 'svelte/elements'
  import { Marquee as MarqueePrimitive, type MarqueeContentProps } from '@hamur/ui-svelte/marquee'
  import { marqueeContentClassName } from '../../styles/marquee.ts'
  import { cn } from '../../styles/utils.ts'

  let {
    ref = $bindable(null),
    class: className,
    ...restProps
  }: MarqueeContentProps & { class?: ClassValue; ref?: HTMLDivElement | null } = $props()
</script>

<MarqueePrimitive.Content
  bind:ref
  data-slot="marquee-content"
  class={cn(marqueeContentClassName, className)}
  {...restProps}
/>
