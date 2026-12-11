import { Rating, RatingClear, RatingItem, RatingValue } from '@hamur/ui/react/rating'

const stars = [1, 2, 3, 4, 5]

// shadcn has no Rating; the content follows the headless Rating's demo.
export default function RatingDemo() {
  return (
    <Rating aria-label="Rating" step={0.5} defaultValue={3.5}>
      {stars.map((star) => (
        <RatingItem key={star} value={star} />
      ))}
      <RatingValue />
      <RatingClear />
    </Rating>
  )
}
