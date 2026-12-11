import { Rating } from '@hamur/ui-react/rating'

const stars = [1, 2, 3, 4, 5]

export default function RatingReadOnlyExample() {
  return (
    <div className="stack">
      <div className="field">
        <span id="rating-read-only-label" className="rating-label">
          Your last rating (read-only)
        </span>
        <Rating.Root
          className="rating"
          readOnly
          defaultValue={4}
          aria-labelledby="rating-read-only-label"
        >
          {stars.map((star) => (
            <Rating.Item key={star} value={star} className="rating-item" />
          ))}
          <Rating.Value className="rating-value" />
        </Rating.Root>
      </div>
      <div className="field">
        <span id="rating-disabled-label" className="rating-label">
          Delivery (disabled until it arrives)
        </span>
        <Rating.Root
          className="rating"
          disabled
          defaultValue={2}
          aria-labelledby="rating-disabled-label"
        >
          {stars.map((star) => (
            <Rating.Item key={star} value={star} className="rating-item" />
          ))}
          <Rating.Value className="rating-value" />
        </Rating.Root>
      </div>
    </div>
  )
}
