import { createSignal, For } from 'solid-js'
import { SegmentGroup } from '@hamur/ui-solid/segment-group'

type Align = 'left' | 'center' | 'right'

const alignments: { value: Align; label: string; lines: string[] }[] = [
  { value: 'left', label: 'Align left', lines: ['M4 6h16', 'M4 12h10', 'M4 18h14'] },
  { value: 'center', label: 'Align center', lines: ['M4 6h16', 'M7 12h10', 'M5 18h14'] },
  { value: 'right', label: 'Align right', lines: ['M4 6h16', 'M10 12h10', 'M6 18h14'] },
]

export default function SegmentGroupControlledExample() {
  const [align, setAlign] = createSignal<Align>('left')
  return (
    <div class="stack">
      <div class="row">
        <SegmentGroup.Root
          class="segment-group"
          aria-label="Text alignment"
          value={align()}
          onValueChange={(next: Align) => setAlign(next)}
        >
          <SegmentGroup.Indicator class="segment-group-indicator" />
          <For each={alignments}>
            {(alignment) => (
              <SegmentGroup.Item
                class="segment-group-item segment-group-icon"
                value={alignment.value}
                aria-label={alignment.label}
              >
                <svg width="16" height="16" viewBox="0 0 24 24" aria-hidden="true">
                  <For each={alignment.lines}>{(d) => <path d={d} />}</For>
                </svg>
              </SegmentGroup.Item>
            )}
          </For>
        </SegmentGroup.Root>
        <button type="button" class="button segment-group-reset" onClick={() => setAlign('left')}>
          Reset
        </button>
      </div>
      <p class="segment-group-preview" style={{ 'text-align': align() }}>
        The quick brown fox jumps over the lazy dog.
      </p>
      <p class="muted segment-group-value">Alignment: {align()}</p>
    </div>
  )
}
