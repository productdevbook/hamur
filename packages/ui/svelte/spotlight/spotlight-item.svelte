<script lang="ts">
  import type { ClassValue } from 'svelte/elements'
  import {
    Spotlight as SpotlightPrimitive,
    type SpotlightItemProps,
  } from '@hamur/ui-svelte/spotlight'
  import { spotlightItemClassName } from '../../styles/spotlight.ts'
  import { cn } from '../../styles/utils.ts'

  let {
    ref = $bindable(null),
    class: className,
    ...restProps
  }: SpotlightItemProps & { class?: ClassValue } = $props()
</script>

<SpotlightPrimitive.Item
  bind:ref
  data-slot="spotlight-item"
  class={cn(spotlightItemClassName, className)}
  {...restProps}
/>
