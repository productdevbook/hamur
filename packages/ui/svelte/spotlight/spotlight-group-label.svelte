<script lang="ts">
  import type { ClassValue } from 'svelte/elements'
  import {
    Spotlight as SpotlightPrimitive,
    type SpotlightGroupLabelProps,
  } from '@hamur/ui-svelte/spotlight'
  import { spotlightGroupLabelClassName } from '../../styles/spotlight.ts'
  import { cn } from '../../styles/utils.ts'

  let {
    ref = $bindable(null),
    class: className,
    ...restProps
  }: SpotlightGroupLabelProps & { class?: ClassValue } = $props()
</script>

<SpotlightPrimitive.GroupLabel
  bind:ref
  data-slot="spotlight-group-label"
  class={cn(spotlightGroupLabelClassName, className)}
  {...restProps}
/>
