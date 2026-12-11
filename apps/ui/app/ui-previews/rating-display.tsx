import { RatingDisplay, RatingDisplayItem } from '@hamur/ui/react/rating-display'

const stars = [1, 2, 3, 4, 5]

// shadcn has no Rating Display; the content follows the headless Rating Display's demo.
export default function RatingDisplayDemo() {
  return (
    <RatingDisplay value={4.3}>
      {stars.map((star) => (
        <RatingDisplayItem key={star} index={star} />
      ))}
    </RatingDisplay>
  )
}
