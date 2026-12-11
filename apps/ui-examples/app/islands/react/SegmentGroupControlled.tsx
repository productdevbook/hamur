import * as React from 'react'
import { SegmentGroup } from '@hamur/ui-react/segment-group'

type Align = 'left' | 'center' | 'right'

const alignments: { value: Align; label: string; lines: string[] }[] = [
  { value: 'left', label: 'Align left', lines: ['M4 6h16', 'M4 12h10', 'M4 18h14'] },
  { value: 'center', label: 'Align center', lines: ['M4 6h16', 'M7 12h10', 'M5 18h14'] },
  { value: 'right', label: 'Align right', lines: ['M4 6h16', 'M10 12h10', 'M6 18h14'] },
]

export default function SegmentGroupControlledExample() {
  const [align, setAlign] = React.useState<Align>('left')
  return (
    <div className="stack">
      <div className="row">
        <SegmentGroup.Root
          className="segment-group"
          aria-label="Text alignment"
          value={align}
          onValueChange={setAlign}
        >
          <SegmentGroup.Indicator className="segment-group-indicator" />
          {alignments.map((alignment) => (
            <SegmentGroup.Item
              key={alignment.value}
              className="segment-group-item segment-group-icon"
              value={alignment.value}
              aria-label={alignment.label}
            >
              <svg width="16" height="16" viewBox="0 0 24 24" aria-hidden="true">
                {alignment.lines.map((d) => (
                  <path key={d} d={d} />
                ))}
              </svg>
            </SegmentGroup.Item>
          ))}
        </SegmentGroup.Root>
        <button
          type="button"
          className="button segment-group-reset"
          onClick={() => setAlign('left')}
        >
          Reset
        </button>
      </div>
      <p className="segment-group-preview" style={{ textAlign: align }}>
        The quick brown fox jumps over the lazy dog.
      </p>
      <p className="muted segment-group-value">Alignment: {align}</p>
    </div>
  )
}
