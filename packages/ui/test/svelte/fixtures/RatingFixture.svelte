<script lang="ts">
  import { Rating, RatingClear, RatingItem, RatingValue } from '../../../svelte/rating'

  let {
    defaultValue = 2,
    step,
    class: className,
  }: { defaultValue?: number; step?: number; class?: string } = $props()
</script>

<Rating aria-label="Rating" {defaultValue} {step} class={className}>
  {#each [1, 2, 3, 4, 5] as value (value)}
    <RatingItem {value} />
  {/each}
  <RatingClear />
  <RatingValue />
</Rating>
