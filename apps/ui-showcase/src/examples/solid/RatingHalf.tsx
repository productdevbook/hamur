import { createSignal, For } from 'solid-js'
import { Rating } from '@hamur/ui-solid/rating'

const stars = [1, 2, 3, 4, 5]

export default function RatingHalfExample() {
  const [value, setValue] = createSignal<number | null>(2.5)
  const [preview, setPreview] = createSignal<number | null>(null)
  return (
    <div class="field">
      <span id="rating-half-label" class="rating-label">
        Sound quality
      </span>
      <Rating.Root
        class="rating"
        step={0.5}
        value={value()}
        onValueChange={(next) => setValue(next)}
        onPreviewValueChange={(next) => setPreview(next)}
        aria-labelledby="rating-half-label"
      >
        <For each={stars}>{(star) => <Rating.Item value={star} class="rating-item" />}</For>
        <Rating.Value class="rating-value" />
      </Rating.Root>
      <p class="muted">
        Value: {value() ?? 'none'}. Preview: {preview() ?? 'none'}.
      </p>
    </div>
  )
}
