import { For } from 'solid-js'
import { Rating, RatingClear, RatingItem, RatingValue } from '@hamur/ui/solid/rating'

const stars = [1, 2, 3, 4, 5]

// shadcn has no Rating; the content follows the headless Rating's demo.
export default function RatingDemo() {
  return (
    <Rating aria-label="Rating" step={0.5} defaultValue={3.5}>
      <For each={stars}>{(star) => <RatingItem value={star} />}</For>
      <RatingValue />
      <RatingClear />
    </Rating>
  )
}
