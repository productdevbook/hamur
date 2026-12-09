import { afterEach, describe, it } from 'vitest'
import {
  SegmentGroup,
  SegmentGroupIndicator,
  SegmentGroupItem,
} from '../../solid/segment-group.tsx'
import * as styles from '../../styles/segment-group.ts'
import { cn } from '../../styles/utils.ts'
import {
  defaultValue,
  expectPressSelects,
  expectSegmentGroup,
  items,
  label,
} from '../segment-group-fixture.ts'
import { cleanup, interact, render } from './render.tsx'

afterEach(cleanup)

const classNames = {
  root: cn(styles.segmentGroupClassName, 'mt-7'),
  indicator: styles.segmentGroupIndicatorClassName,
  item: styles.segmentGroupItemClassName,
}

function Example() {
  return (
    <SegmentGroup class="mt-7" aria-label={label} defaultValue={defaultValue}>
      <SegmentGroupIndicator />
      {items.map((item) => (
        <SegmentGroupItem value={item.value}>{item.label}</SegmentGroupItem>
      ))}
    </SegmentGroup>
  )
}

describe('SegmentGroup', () => {
  it('renders the muted track, the pill Indicator and the Items with Week checked', async () => {
    await render(() => <Example />)
    expectSegmentGroup(classNames)
  })

  it('checks the pressed Item', async () => {
    await render(() => <Example />)
    await expectPressSelects(interact)
  })
})
