import { Rating } from '@hamur/ui-react/rating'
import { play } from './_play'

const stars = [1, 2, 3, 4, 5]

export default function RatingExample() {
  return (
    <div className="field">
      <span id="rating-recipe-label" className="rating-label">
        Rate this recipe
      </span>
      <Rating.Root
        className="rating"
        defaultValue={3}
        aria-labelledby="rating-recipe-label"
        {...play('Root')}
      >
        {stars.map((star) => (
          <Rating.Item key={star} value={star} className="rating-item" {...play('Item')} />
        ))}
        <Rating.Value className="rating-value" {...play('Value')} />
        <Rating.Clear className="button rating-clear" {...play('Clear')}>
          Clear
        </Rating.Clear>
      </Rating.Root>
    </div>
  )
}
