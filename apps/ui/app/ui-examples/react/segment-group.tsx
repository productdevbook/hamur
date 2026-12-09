import {
  SegmentGroup,
  SegmentGroupIndicator,
  SegmentGroupItem,
} from '@/components/ui/segment-group'

const views = ['Day', 'Week', 'Month']

export default function SegmentGroupDemo() {
  return (
    <SegmentGroup aria-label="View" defaultValue="week">
      <SegmentGroupIndicator />
      {views.map((view) => (
        <SegmentGroupItem key={view} value={view.toLowerCase()}>
          {view}
        </SegmentGroupItem>
      ))}
    </SegmentGroup>
  )
}
