<script lang="ts">
  import type { ClassValue } from 'svelte/elements'
  import {
    Spotlight as SpotlightPrimitive,
    type SpotlightEmptyProps,
  } from '@hamur/ui-svelte/spotlight'
  import { spotlightEmptyClassName } from '../../styles/spotlight.ts'
  import { cn } from '../../styles/utils.ts'

  let {
    ref = $bindable(null),
    class: className,
    ...restProps
  }: SpotlightEmptyProps & { class?: ClassValue } = $props()
</script>

<SpotlightPrimitive.Empty
  bind:ref
  data-slot="spotlight-empty"
  class={cn(spotlightEmptyClassName, className)}
  {...restProps}
/>
