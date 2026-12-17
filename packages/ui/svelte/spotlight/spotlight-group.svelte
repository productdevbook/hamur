<script lang="ts">
  import type { ClassValue } from 'svelte/elements'
  import {
    Spotlight as SpotlightPrimitive,
    type SpotlightGroupProps,
  } from '@hamur/ui-svelte/spotlight'
  import { spotlightGroupClassName } from '../../styles/spotlight.ts'
  import { cn } from '../../styles/utils.ts'

  let {
    ref = $bindable(null),
    class: className,
    ...restProps
  }: SpotlightGroupProps & { class?: ClassValue } = $props()
</script>

<SpotlightPrimitive.Group
  bind:ref
  data-slot="spotlight-group"
  class={cn(spotlightGroupClassName, className)}
  {...restProps}
/>
