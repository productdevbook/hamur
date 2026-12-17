<script lang="ts">
  import type { ClassValue } from 'svelte/elements'
  import {
    Spotlight as SpotlightPrimitive,
    type SpotlightStatusProps,
  } from '@hamur/ui-svelte/spotlight'
  import { spotlightStatusClassName } from '../../styles/spotlight.ts'
  import { cn } from '../../styles/utils.ts'

  let {
    ref = $bindable(null),
    class: className,
    ...restProps
  }: SpotlightStatusProps & { class?: ClassValue } = $props()
</script>

<SpotlightPrimitive.Status
  bind:ref
  data-slot="spotlight-status"
  class={cn(spotlightStatusClassName, className)}
  {...restProps}
/>
