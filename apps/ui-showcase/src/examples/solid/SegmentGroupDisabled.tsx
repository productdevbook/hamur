import { SegmentGroup } from '@hamur/ui-solid/segment-group'

export default function SegmentGroupDisabledExample() {
  return (
    <div class="stack">
      <SegmentGroup.Root class="segment-group" aria-label="Billing" defaultValue="monthly">
        <SegmentGroup.Indicator class="segment-group-indicator" />
        <SegmentGroup.Item class="segment-group-item" value="monthly">
          Monthly
        </SegmentGroup.Item>
        <SegmentGroup.Item class="segment-group-item" value="yearly">
          Yearly
        </SegmentGroup.Item>
        <SegmentGroup.Item class="segment-group-item" value="lifetime" disabled>
          Lifetime
        </SegmentGroup.Item>
      </SegmentGroup.Root>
      <p class="muted">Lifetime is sold out.</p>
    </div>
  )
}
