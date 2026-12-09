import { SegmentGroup } from '@hamur/ui-react/segment-group'

export default function SegmentGroupDisabledExample() {
  return (
    <div className="stack">
      <SegmentGroup.Root className="segment-group" aria-label="Billing" defaultValue="monthly">
        <SegmentGroup.Indicator className="segment-group-indicator" />
        <SegmentGroup.Item className="segment-group-item" value="monthly">
          Monthly
        </SegmentGroup.Item>
        <SegmentGroup.Item className="segment-group-item" value="yearly">
          Yearly
        </SegmentGroup.Item>
        <SegmentGroup.Item className="segment-group-item" value="lifetime" disabled>
          Lifetime
        </SegmentGroup.Item>
      </SegmentGroup.Root>
      <p className="muted">Lifetime is sold out.</p>
    </div>
  )
}
