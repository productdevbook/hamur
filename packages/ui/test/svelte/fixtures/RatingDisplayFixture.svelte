<script lang="ts">
  import { RatingDisplay, RatingDisplayItem } from '../../../svelte/rating-display'

  let { value, class: className }: { value: number; class?: string } = $props()
</script>

<RatingDisplay {value} class={className}>
  {#each [1, 2, 3, 4, 5] as index (index)}
    <RatingDisplayItem {index} />
  {/each}
</RatingDisplay>
