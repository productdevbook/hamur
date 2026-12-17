<script lang="ts">
  import type { ClassValue } from 'svelte/elements'
  import {
    Spotlight as SpotlightPrimitive,
    type SpotlightListProps,
  } from '@hamur/ui-svelte/spotlight'
  import { spotlightListClassName } from '../../styles/spotlight.ts'
  import { cn } from '../../styles/utils.ts'

  let {
    ref = $bindable(null),
    class: className,
    ...restProps
  }: SpotlightListProps & { class?: ClassValue } = $props()
</script>

<SpotlightPrimitive.List
  bind:ref
  data-slot="spotlight-list"
  class={cn(spotlightListClassName, className)}
  {...restProps}
/>
