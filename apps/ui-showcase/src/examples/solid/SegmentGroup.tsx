import { For } from 'solid-js'
import { SegmentGroup } from '@hamur/ui-solid/segment-group'
import { play } from '../play'

const views = [
  { value: 'day', label: 'Day' },
  { value: 'week', label: 'Week' },
  { value: 'month', label: 'Month' },
]

export default function SegmentGroupExample() {
  return (
    <div>
      <h3 id="segment-group-view" class="segment-group-heading">
        View
      </h3>
      <SegmentGroup.Root
        class="segment-group"
        aria-labelledby="segment-group-view"
        defaultValue="week"
        {...play('Root')}
      >
        <SegmentGroup.Indicator class="segment-group-indicator" {...play('Indicator')} />
        <For each={views}>
          {(view) => (
            <SegmentGroup.Item class="segment-group-item" value={view.value} {...play('Item')}>
              {view.label}
            </SegmentGroup.Item>
          )}
        </For>
      </SegmentGroup.Root>
    </div>
  )
}
