import { For } from 'solid-js'
import {
  SegmentGroup,
  SegmentGroupIndicator,
  SegmentGroupItem,
} from '@hamur/ui/solid/segment-group'

const views = ['Day', 'Week', 'Month']

export default function SegmentGroupDemo() {
  return (
    <SegmentGroup aria-label="View" defaultValue="week">
      <SegmentGroupIndicator />
      <For each={views}>
        {(view) => <SegmentGroupItem value={view.toLowerCase()}>{view}</SegmentGroupItem>}
      </For>
    </SegmentGroup>
  )
}
