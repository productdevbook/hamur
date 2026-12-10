<script lang="ts">
  import { RatingDisplay } from '../../../src/rating-display'
</script>

<RatingDisplay.Root value={4.3}>
  {#each [1, 2, 3, 4, 5] as star (star)}
    <RatingDisplay.Item index={star}>★</RatingDisplay.Item>
  {/each}
</RatingDisplay.Root>
<p>after</p>
