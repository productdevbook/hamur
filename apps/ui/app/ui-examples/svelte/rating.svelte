<script lang="ts">
  import {
    Rating,
    RatingClear,
    RatingItem,
    RatingValue,
  } from '#lib/components/ui/rating/index.js'

  const stars = [1, 2, 3, 4, 5]
</script>

<!-- shadcn has no Rating; the content follows the headless Rating's demo. -->
<Rating aria-label="Rating" step={0.5} defaultValue={3.5}>
  {#each stars as star (star)}
    <RatingItem value={star} />
  {/each}
  <RatingValue />
  <RatingClear />
</Rating>
