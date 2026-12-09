import { h } from 'vue'
import { afterEach, describe, it } from 'vitest'
import * as styles from '../../styles/segment-group.ts'
import { cn } from '../../styles/utils.ts'
import { SegmentGroup, SegmentGroupIndicator, SegmentGroupItem } from '../../vue/segment-group'
import {
  defaultValue,
  expectPressSelects,
  expectSegmentGroup,
  items,
  label,
} from '../segment-group-fixture.ts'
import { unmountAll } from './mount.ts'
import { render } from './parts.ts'

afterEach(unmountAll)

const classNames = {
  root: cn(styles.segmentGroupClassName, 'mt-7'),
  indicator: styles.segmentGroupIndicatorClassName,
  item: styles.segmentGroupItemClassName,
}

const example = () =>
  h(SegmentGroup, { class: 'mt-7', 'aria-label': label, defaultValue }, () => [
    h(SegmentGroupIndicator),
    ...items.map((item) => h(SegmentGroupItem, { value: item.value }, () => item.label)),
  ])

describe('SegmentGroup', () => {
  it('renders the muted track, the pill Indicator and the Items with Week checked', async () => {
    await render(example)
    expectSegmentGroup(classNames)
  })

  it('checks the pressed Item', async () => {
    await render(example)
    await expectPressSelects()
  })
})
