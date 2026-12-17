<script lang="ts">
  import type { ClassValue } from 'svelte/elements'
  import {
    Spotlight as SpotlightPrimitive,
    type SpotlightDescriptionProps,
  } from '@hamur/ui-svelte/spotlight'
  import { spotlightDescriptionClassName } from '../../styles/spotlight.ts'
  import { cn } from '../../styles/utils.ts'

  let {
    ref = $bindable(null),
    class: className,
    ...restProps
  }: SpotlightDescriptionProps & { class?: ClassValue } = $props()
</script>

<SpotlightPrimitive.Description
  bind:ref
  data-slot="spotlight-description"
  class={cn(spotlightDescriptionClassName, className)}
  {...restProps}
/>
