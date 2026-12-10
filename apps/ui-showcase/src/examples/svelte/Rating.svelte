<script lang="ts">
  import { Rating } from '@hamur/ui-svelte/rating'
  import { play } from '../play'

  const stars = [1, 2, 3, 4, 5]
</script>

<div class="field">
  <span id="rating-recipe-label" class="rating-label">Rate this recipe</span>
  <Rating.Root
    class="rating"
    defaultValue={3}
    aria-labelledby="rating-recipe-label"
    {...play('Root')}
  >
    {#each stars as star (star)}
      <Rating.Item value={star} class="rating-item" {...play('Item')} />
    {/each}
    <Rating.Value class="rating-value" {...play('Value')} />
    <Rating.Clear class="button rating-clear" {...play('Clear')}>Clear</Rating.Clear>
  </Rating.Root>
</div>
