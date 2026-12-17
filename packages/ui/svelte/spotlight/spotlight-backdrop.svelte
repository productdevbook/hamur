<script lang="ts">
  import type { ClassValue } from 'svelte/elements'
  import {
    Spotlight as SpotlightPrimitive,
    type SpotlightBackdropProps,
  } from '@hamur/ui-svelte/spotlight'
  import { spotlightBackdropClassName } from '../../styles/spotlight.ts'
  import { cn } from '../../styles/utils.ts'

  let {
    ref = $bindable(null),
    class: className,
    ...restProps
  }: SpotlightBackdropProps & { class?: ClassValue } = $props()
</script>

<SpotlightPrimitive.Backdrop
  bind:ref
  data-slot="spotlight-backdrop"
  class={cn(spotlightBackdropClassName, className)}
  {...restProps}
/>
