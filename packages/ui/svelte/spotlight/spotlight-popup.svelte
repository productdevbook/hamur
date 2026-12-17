<script lang="ts">
  import type { ClassValue } from 'svelte/elements'
  import {
    Spotlight as SpotlightPrimitive,
    type SpotlightPopupProps,
  } from '@hamur/ui-svelte/spotlight'
  import { spotlightPopupClassName } from '../../styles/spotlight.ts'
  import { cn } from '../../styles/utils.ts'

  let {
    ref = $bindable(null),
    class: className,
    ...restProps
  }: SpotlightPopupProps & { class?: ClassValue } = $props()
</script>

<SpotlightPrimitive.Popup
  bind:ref
  data-slot="spotlight-popup"
  class={cn(spotlightPopupClassName, className)}
  {...restProps}
/>
