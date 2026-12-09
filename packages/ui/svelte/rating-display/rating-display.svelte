<script lang="ts">
  import type { ClassValue } from 'svelte/elements'
  import {
    RatingDisplay as RatingDisplayPrimitive,
    type RatingDisplayRootProps,
  } from '@hamur/ui-svelte/rating-display'
  import { ratingDisplayClassName } from '../../styles/rating-display.ts'
  import { cn } from '../../styles/utils.ts'

  // No shadcn item: one name per Base UI part (BN-331, question 10). The children are one
  // `RatingDisplayItem` per star.
  let {
    ref = $bindable(null),
    class: className,
    ...restProps
  }: RatingDisplayRootProps & { class?: ClassValue } = $props()
</script>

<RatingDisplayPrimitive.Root
  bind:ref
  data-slot="rating-display"
  class={cn(ratingDisplayClassName, className)}
  {...restProps}
/>
