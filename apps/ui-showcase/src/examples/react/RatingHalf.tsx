import * as React from 'react'
import { Rating } from '@hamur/ui-react/rating'

const stars = [1, 2, 3, 4, 5]

export default function RatingHalfExample() {
  const [value, setValue] = React.useState<number | null>(2.5)
  const [preview, setPreview] = React.useState<number | null>(null)
  return (
    <div className="field">
      <span id="rating-half-label" className="rating-label">
        Sound quality
      </span>
      <Rating.Root
        className="rating"
        step={0.5}
        value={value}
        onValueChange={setValue}
        onPreviewValueChange={setPreview}
        aria-labelledby="rating-half-label"
      >
        {stars.map((star) => (
          <Rating.Item key={star} value={star} className="rating-item" />
        ))}
        <Rating.Value className="rating-value" />
      </Rating.Root>
      <p className="muted">
        Value: {value ?? 'none'}. Preview: {preview ?? 'none'}.
      </p>
    </div>
  )
}
