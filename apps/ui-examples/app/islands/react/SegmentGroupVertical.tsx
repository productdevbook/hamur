import { SegmentGroup } from '@hamur/ui-react/segment-group'

const densities = [
  { value: 'compact', label: 'Compact' },
  { value: 'comfortable', label: 'Comfortable' },
  { value: 'spacious', label: 'Spacious' },
]

export default function SegmentGroupVerticalExample() {
  return (
    <SegmentGroup.Root
      className="segment-group"
      aria-label="Row density"
      orientation="vertical"
      defaultValue="comfortable"
    >
      <SegmentGroup.Indicator className="segment-group-indicator" />
      {densities.map((density) => (
        <SegmentGroup.Item key={density.value} className="segment-group-item" value={density.value}>
          {density.label}
        </SegmentGroup.Item>
      ))}
    </SegmentGroup.Root>
  )
}
