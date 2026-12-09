<script lang="ts">
  import { RatingDisplay, RatingDisplayItem } from '#lib/components/ui/rating-display/index.js'

  const stars = [1, 2, 3, 4, 5]
</script>

<!-- shadcn has no Rating Display; the content follows the headless Rating Display's demo. -->
<RatingDisplay value={4.3}>
  {#each stars as star (star)}
    <RatingDisplayItem index={star} />
  {/each}
</RatingDisplay>
