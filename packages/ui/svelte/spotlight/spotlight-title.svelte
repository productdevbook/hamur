<script lang="ts">
  import type { ClassValue } from 'svelte/elements'
  import {
    Spotlight as SpotlightPrimitive,
    type SpotlightTitleProps,
  } from '@hamur/ui-svelte/spotlight'
  import { spotlightTitleClassName } from '../../styles/spotlight.ts'
  import { cn } from '../../styles/utils.ts'

  let {
    ref = $bindable(null),
    class: className,
    ...restProps
  }: SpotlightTitleProps & { class?: ClassValue } = $props()
</script>

<SpotlightPrimitive.Title
  bind:ref
  data-slot="spotlight-title"
  class={cn(spotlightTitleClassName, className)}
  {...restProps}
/>
