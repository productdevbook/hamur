<script lang="ts">
  import { RatingDisplay } from '@hamur/ui-svelte/rating-display'
  import { play } from './_play'

  const rows = [
    { name: 'Trail shoes', value: 4.5, max: 5, note: '212 reviews' },
    { name: 'Rain jacket', value: 3.5, max: 5, note: '64 reviews' },
    { name: 'Route difficulty', value: 2, max: 3, note: 'Moderate' },
  ]
</script>

<div class="stack">
  {#each rows as row (row.name)}
    <div class="rating-summary">
      <strong class="rating-name">{row.name}</strong>
      <RatingDisplay.Root class="rating" value={row.value} max={row.max} {...play('Root')}>
        {#each Array.from({ length: row.max }, (_, index) => index + 1) as star (star)}
          <RatingDisplay.Item index={star} class="rating-item" {...play('Item')} />
        {/each}
      </RatingDisplay.Root>
      <p class="muted">{row.note}</p>
    </div>
  {/each}
</div>
