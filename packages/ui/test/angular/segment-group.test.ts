import '@angular/compiler'
import { afterEach, describe, it } from 'vitest'
import {
  SegmentGroup,
  SegmentGroupIndicator,
  SegmentGroupItem,
} from '../../angular/segment-group/segment-group.ts'
import * as styles from '../../styles/segment-group.ts'
import { cn } from '../../styles/utils.ts'
import {
  defaultValue,
  expectPressSelects,
  expectSegmentGroup,
  items,
  label,
} from '../segment-group-fixture.ts'
import { renderTemplate } from './parts.ts'
import { flush, unmountAll } from './render.ts'

afterEach(unmountAll)

const parts = [SegmentGroup, SegmentGroupIndicator, SegmentGroupItem]

const classNames = {
  root: cn(styles.segmentGroupClassName, 'mt-7'),
  indicator: styles.segmentGroupIndicatorClassName,
  item: styles.segmentGroupItemClassName,
}

const template = `<div uiSegmentGroup aria-label="${label}" defaultValue="${defaultValue}" [class]="'mt-7'">
  <span uiSegmentGroupIndicator></span>
  ${items.map((item) => `<span uiSegmentGroupItem value="${item.value}">${item.label}</span>`).join('')}
</div>`

async function press(action: () => void) {
  action()
  await flush()
}

describe('SegmentGroup', () => {
  it('renders the muted track, the pill Indicator and the Items with Week checked', async () => {
    await renderTemplate(parts, template)
    await flush()
    expectSegmentGroup(classNames)
  })

  it('checks the pressed Item', async () => {
    await renderTemplate(parts, template)
    await flush()
    await expectPressSelects(press)
  })
})
