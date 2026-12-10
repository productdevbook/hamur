<script lang="ts">
  import type { ClassValue } from 'svelte/elements'
  import { Marquee as MarqueePrimitive, type MarqueeRootProps } from '@hamur/ui-svelte/marquee'
  import { marqueeClassName } from '../../styles/marquee.ts'
  import { cn } from '../../styles/utils.ts'

  let {
    ref = $bindable(null),
    class: className,
    ...restProps
  }: MarqueeRootProps & { class?: ClassValue; ref?: HTMLElementTagNameMap['div'] | null } = $props()
</script>

<MarqueePrimitive.Root
  bind:ref
  data-slot="marquee"
  class={cn(marqueeClassName, className)}
  {...restProps}
/>
