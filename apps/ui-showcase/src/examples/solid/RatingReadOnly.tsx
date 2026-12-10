import { For } from 'solid-js'
import { Rating } from '@hamur/ui-solid/rating'

const stars = [1, 2, 3, 4, 5]

export default function RatingReadOnlyExample() {
  return (
    <div class="stack">
      <div class="field">
        <span id="rating-read-only-label" class="rating-label">
          Your last rating (read-only)
        </span>
        <Rating.Root
          class="rating"
          readOnly
          defaultValue={4}
          aria-labelledby="rating-read-only-label"
        >
          <For each={stars}>{(star) => <Rating.Item value={star} class="rating-item" />}</For>
          <Rating.Value class="rating-value" />
        </Rating.Root>
      </div>
      <div class="field">
        <span id="rating-disabled-label" class="rating-label">
          Delivery (disabled until it arrives)
        </span>
        <Rating.Root
          class="rating"
          disabled
          defaultValue={2}
          aria-labelledby="rating-disabled-label"
        >
          <For each={stars}>{(star) => <Rating.Item value={star} class="rating-item" />}</For>
          <Rating.Value class="rating-value" />
        </Rating.Root>
      </div>
    </div>
  )
}
