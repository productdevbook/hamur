import { SegmentGroup } from '@hamur/ui-react/segment-group'
import { play } from './_play'

const views = [
  { value: 'day', label: 'Day' },
  { value: 'week', label: 'Week' },
  { value: 'month', label: 'Month' },
]

export default function SegmentGroupExample() {
  return (
    <div>
      <h3 id="segment-group-view" className="segment-group-heading">
        View
      </h3>
      <SegmentGroup.Root
        className="segment-group"
        aria-labelledby="segment-group-view"
        defaultValue="week"
        {...play('Root')}
      >
        <SegmentGroup.Indicator className="segment-group-indicator" {...play('Indicator')} />
        {views.map((view) => (
          <SegmentGroup.Item
            key={view.value}
            className="segment-group-item"
            value={view.value}
            {...play('Item')}
          >
            {view.label}
          </SegmentGroup.Item>
        ))}
      </SegmentGroup.Root>
    </div>
  )
}
