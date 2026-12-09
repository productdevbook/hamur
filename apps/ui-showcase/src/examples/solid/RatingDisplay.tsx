import { For } from 'solid-js'
import { RatingDisplay } from '@hamur/ui-solid/rating-display'
import { play } from '../play'

const stars = [1, 2, 3, 4, 5]

export default function RatingDisplayExample() {
  return (
    <div class="rating-summary">
      <RatingDisplay.Root class="rating" value={4.3} {...play('Root')}>
        <For each={stars}>
          {(star) => <RatingDisplay.Item index={star} class="rating-item" {...play('Item')} />}
        </For>
      </RatingDisplay.Root>
      <p class="muted">
        <span aria-hidden="true">4.3 · </span>128 reviews
      </p>
    </div>
  )
}
