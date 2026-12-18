import * as React from 'react'
import { ImageCompare } from '@hamur/ui-react/image-compare'
import photo from '../../assets/image-cropper-photo.jpg'
import { play } from './_play'

const presets = [
  { label: 'After only', value: 0 },
  { label: 'Split', value: 50 },
  { label: 'Before only', value: 100 },
]

export default function ImageCompareControlledExample() {
  const [value, setValue] = React.useState(50)
  return (
    <div className="stack">
      <ImageCompare.Root
        className="image-compare"
        value={value}
        {...play('Root', { onValueChange: setValue })}
      >
        <ImageCompare.Before
          className="image-compare-layer image-compare-before"
          {...play('Before')}
        >
          <img src={photo} alt="The lake photo before editing, in muted grey" />
          <span className="image-compare-label">Before</span>
        </ImageCompare.Before>
        <ImageCompare.After className="image-compare-layer image-compare-after" {...play('After')}>
          <img src={photo} alt="The lake photo after editing, in full color" />
          <span className="image-compare-label">After</span>
        </ImageCompare.After>
        <ImageCompare.Divider className="image-compare-divider" {...play('Divider')} />
        <ImageCompare.Handle
          className="image-compare-handle"
          aria-label="Photo before and after editing"
          {...play('Handle')}
        />
      </ImageCompare.Root>
      <div className="image-compare-actions">
        {presets.map((preset) => (
          <button
            key={preset.label}
            className="button"
            type="button"
            onClick={() => setValue(preset.value)}
          >
            {preset.label}
          </button>
        ))}
      </div>
      <p className="muted">Showing {value}% of Before</p>
    </div>
  )
}
