<script lang="ts">
  import type { ClassValue } from 'svelte/elements'
  import {
    Lightbox as LightboxPrimitive,
    type LightboxViewportProps,
  } from '@hamur/ui-svelte/lightbox'
  import { lightboxViewportClassName } from '../../styles/lightbox.ts'
  import { cn } from '../../styles/utils.ts'

  let {
    ref = $bindable(null),
    class: className,
    ...restProps
  }: LightboxViewportProps & { ref?: HTMLDivElement | null; class?: ClassValue } = $props()
</script>

<LightboxPrimitive.Viewport
  bind:ref
  data-slot="lightbox-viewport"
  class={cn(lightboxViewportClassName, className)}
  {...restProps}
/>
