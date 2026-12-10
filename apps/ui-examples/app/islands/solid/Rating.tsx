import { For } from 'solid-js'
import { Rating } from '@hamur/ui-solid/rating'
import { play } from './_play'

const stars = [1, 2, 3, 4, 5]

export default function RatingExample() {
  return (
    <div class="field">
      <span id="rating-recipe-label" class="rating-label">
        Rate this recipe
      </span>
      <Rating.Root
        class="rating"
        defaultValue={3}
        aria-labelledby="rating-recipe-label"
        {...play('Root')}
      >
        <For each={stars}>
          {(star) => <Rating.Item value={star} class="rating-item" {...play('Item')} />}
        </For>
        <Rating.Value class="rating-value" {...play('Value')} />
        <Rating.Clear class="button rating-clear" {...play('Clear')}>
          Clear
        </Rating.Clear>
      </Rating.Root>
    </div>
  )
}
