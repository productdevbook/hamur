<script lang="ts">
  import type { ClassValue } from 'svelte/elements'
  import { Rating as RatingPrimitive, type RatingRootProps } from '@hamur/ui-svelte/rating'
  import { ratingClassName } from '../../styles/rating.ts'
  import { cn } from '../../styles/utils.ts'

  // No shadcn item: one name per Base UI part (BN-331, question 10). The children are one
  // `RatingItem` per star, as the headless anatomy has it.
  let {
    ref = $bindable(null),
    class: className,
    ...restProps
  }: RatingRootProps & { class?: ClassValue } = $props()
</script>

<RatingPrimitive.Root
  bind:ref
  data-slot="rating"
  class={cn(ratingClassName, className)}
  {...restProps}
/>
