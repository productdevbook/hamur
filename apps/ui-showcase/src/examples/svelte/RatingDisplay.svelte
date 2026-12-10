<script lang="ts">
  import { RatingDisplay } from '@hamur/ui-svelte/rating-display'
  import { play } from '../play'

  const stars = [1, 2, 3, 4, 5]
</script>

<div class="rating-summary">
  <RatingDisplay.Root class="rating" value={4.3} {...play('Root')}>
    {#each stars as star (star)}
      <RatingDisplay.Item index={star} class="rating-item" {...play('Item')} />
    {/each}
  </RatingDisplay.Root>
  <p class="muted"><span aria-hidden="true">4.3 · </span>128 reviews</p>
</div>
