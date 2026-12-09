import { For } from 'solid-js'
import { SegmentGroup } from '@hamur/ui-solid/segment-group'

const densities = [
  { value: 'compact', label: 'Compact' },
  { value: 'comfortable', label: 'Comfortable' },
  { value: 'spacious', label: 'Spacious' },
]

export default function SegmentGroupVerticalExample() {
  return (
    <SegmentGroup.Root
      class="segment-group"
      aria-label="Row density"
      orientation="vertical"
      defaultValue="comfortable"
    >
      <SegmentGroup.Indicator class="segment-group-indicator" />
      <For each={densities}>
        {(density) => (
          <SegmentGroup.Item class="segment-group-item" value={density.value}>
            {density.label}
          </SegmentGroup.Item>
        )}
      </For>
    </SegmentGroup.Root>
  )
}
