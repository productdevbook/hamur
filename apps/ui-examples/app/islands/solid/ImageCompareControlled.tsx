import { createSignal, For } from 'solid-js'
import { ImageCompare } from '@hamur/ui-solid/image-compare'
import photo from '../../assets/image-cropper-photo.jpg'
import { play } from './_play'

const presets = [
  { label: 'After only', value: 0 },
  { label: 'Split', value: 50 },
  { label: 'Before only', value: 100 },
]

export default function ImageCompareControlledExample() {
  const [value, setValue] = createSignal(50)
  return (
    <div class="stack">
      <ImageCompare.Root
        class="image-compare"
        value={value()}
        {...play('Root', { onValueChange: (next: number) => setValue(next) })}
      >
        <ImageCompare.Before class="image-compare-layer image-compare-before" {...play('Before')}>
          <img src={photo} alt="The lake photo before editing, in muted grey" />
          <span class="image-compare-label">Before</span>
        </ImageCompare.Before>
        <ImageCompare.After class="image-compare-layer image-compare-after" {...play('After')}>
          <img src={photo} alt="The lake photo after editing, in full color" />
          <span class="image-compare-label">After</span>
        </ImageCompare.After>
        <ImageCompare.Divider class="image-compare-divider" {...play('Divider')} />
        <ImageCompare.Handle
          class="image-compare-handle"
          aria-label="Photo before and after editing"
          {...play('Handle')}
        />
      </ImageCompare.Root>
      <div class="image-compare-actions">
        <For each={presets}>
          {(preset) => (
            <button class="button" type="button" onClick={() => setValue(preset.value)}>
              {preset.label}
            </button>
          )}
        </For>
      </div>
      <p class="muted">Showing {value()}% of Before</p>
    </div>
  )
}
