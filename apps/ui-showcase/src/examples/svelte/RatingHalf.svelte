<script lang="ts">
  import { Rating } from '@hamur/ui-svelte/rating'

  const stars = [1, 2, 3, 4, 5]
  let value = $state<number | null>(2.5)
  let preview = $state<number | null>(null)
</script>

<div class="field">
  <span id="rating-half-label" class="rating-label">Sound quality</span>
  <Rating.Root
    class="rating"
    step={0.5}
    {value}
    onValueChange={(next: number | null) => (value = next)}
    onPreviewValueChange={(next: number | null) => (preview = next)}
    aria-labelledby="rating-half-label"
  >
    {#each stars as star (star)}
      <Rating.Item value={star} class="rating-item" />
    {/each}
    <Rating.Value class="rating-value" />
  </Rating.Root>
  <p class="muted">Value: {value ?? 'none'}. Preview: {preview ?? 'none'}.</p>
</div>
