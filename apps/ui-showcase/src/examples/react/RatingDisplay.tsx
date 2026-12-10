import { RatingDisplay } from '@hamur/ui-react/rating-display'
import { play } from '../play'

const stars = [1, 2, 3, 4, 5]

export default function RatingDisplayExample() {
  return (
    <div className="rating-summary">
      <RatingDisplay.Root className="rating" value={4.3} {...play('Root')}>
        {stars.map((star) => (
          <RatingDisplay.Item key={star} index={star} className="rating-item" {...play('Item')} />
        ))}
      </RatingDisplay.Root>
      <p className="muted">
        <span aria-hidden="true">4.3 · </span>128 reviews
      </p>
    </div>
  )
}
