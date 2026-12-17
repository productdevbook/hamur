<script lang="ts">
  import type { ClassValue } from 'svelte/elements'
  import {
    Spotlight as SpotlightPrimitive,
    type SpotlightSeparatorProps,
  } from '@hamur/ui-svelte/spotlight'
  import { spotlightSeparatorClassName } from '../../styles/spotlight.ts'
  import { cn } from '../../styles/utils.ts'

  let {
    ref = $bindable(null),
    class: className,
    ...restProps
  }: SpotlightSeparatorProps & { class?: ClassValue } = $props()
</script>

<SpotlightPrimitive.Separator
  bind:ref
  data-slot="spotlight-separator"
  class={cn(spotlightSeparatorClassName, className)}
  {...restProps}
/>
