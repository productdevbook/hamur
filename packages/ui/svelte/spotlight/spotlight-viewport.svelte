<script lang="ts">
  import type { ClassValue } from 'svelte/elements'
  import {
    Spotlight as SpotlightPrimitive,
    type SpotlightViewportProps,
  } from '@hamur/ui-svelte/spotlight'
  import { spotlightViewportClassName } from '../../styles/spotlight.ts'
  import { cn } from '../../styles/utils.ts'

  let {
    ref = $bindable(null),
    class: className,
    ...restProps
  }: SpotlightViewportProps & { class?: ClassValue } = $props()
</script>

<SpotlightPrimitive.Viewport
  bind:ref
  data-slot="spotlight-viewport"
  class={cn(spotlightViewportClassName, className)}
  {...restProps}
/>
