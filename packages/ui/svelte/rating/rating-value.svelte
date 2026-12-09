<script lang="ts">
  import type { ClassValue } from 'svelte/elements'
  import { Rating as RatingPrimitive, type RatingValueProps } from '@hamur/ui-svelte/rating'
  import { ratingValueClassName } from '../../styles/rating.ts'
  import { cn } from '../../styles/utils.ts'

  let {
    ref = $bindable(null),
    class: className,
    ...restProps
  }: RatingValueProps & { class?: ClassValue } = $props()
</script>

<RatingPrimitive.Value
  bind:ref
  data-slot="rating-value"
  class={cn(ratingValueClassName, className)}
  {...restProps}
/>
