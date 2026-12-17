<script lang="ts">
  import type { ClassValue } from 'svelte/elements'
  import {
    Spotlight as SpotlightPrimitive,
    type SpotlightInputProps,
  } from '@hamur/ui-svelte/spotlight'
  import { spotlightInputClassName } from '../../styles/spotlight.ts'
  import { cn } from '../../styles/utils.ts'

  let {
    ref = $bindable(null),
    class: className,
    ...restProps
  }: SpotlightInputProps & { class?: ClassValue } = $props()
</script>

<SpotlightPrimitive.Input
  bind:ref
  data-slot="spotlight-input"
  class={cn(spotlightInputClassName, className)}
  {...restProps}
/>
