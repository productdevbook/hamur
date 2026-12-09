import { afterEach, describe, it } from 'vitest'
import * as styles from '../../styles/segment-group.ts'
import { cn } from '../../styles/utils.ts'
import {
  defaultValue,
  expectPressSelects,
  expectSegmentGroup,
  items,
  label,
} from '../segment-group-fixture.ts'
import SegmentGroupFixture from './fixtures/SegmentGroupFixture.svelte'
import { interact, mount, unmountAll } from './mount.ts'

afterEach(unmountAll)

const classNames = {
  root: cn(styles.segmentGroupClassName, 'mt-7'),
  indicator: styles.segmentGroupIndicatorClassName,
  item: styles.segmentGroupItemClassName,
}

describe('SegmentGroup', () => {
  it('renders the muted track, the pill Indicator and the Items with Week checked', async () => {
    await mount(SegmentGroupFixture, { label, defaultValue, items })
    expectSegmentGroup(classNames)
  })

  it('checks the pressed Item', async () => {
    await mount(SegmentGroupFixture, { label, defaultValue, items })
    await expectPressSelects(interact)
  })
})
