import { For } from 'solid-js'
import { RatingDisplay, RatingDisplayItem } from '@/components/ui/rating-display'

const stars = [1, 2, 3, 4, 5]

// shadcn has no Rating Display; the content follows the headless Rating Display's demo.
export default function RatingDisplayDemo() {
  return (
    <RatingDisplay value={4.3}>
      <For each={stars}>{(star) => <RatingDisplayItem index={star} />}</For>
    </RatingDisplay>
  )
}
