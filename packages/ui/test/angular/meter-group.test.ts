// The directives are compiled just in time (vitest.angular.config.mts), which needs the compiler.
import '@angular/compiler'
import { afterEach, describe, expect, it } from 'vitest'
import {
  MeterGroup,
  MeterGroupIndicator,
  MeterGroupItem,
  MeterGroupItemLabel,
  MeterGroupItemValue,
  MeterGroupLabel,
  MeterGroupTrack,
  MeterGroupValue,
} from '../../angular/meter-group/meter-group.ts'
import * as styles from '../../styles/meter-group.ts'
import { expectGroup, groupLabels } from '../range-group-fixture.ts'
import { itRendersParts, renderTemplate, slot } from './parts.ts'
import { unmountAll } from './render.ts'

afterEach(unmountAll)

const parts = [
  MeterGroup,
  MeterGroupLabel,
  MeterGroupValue,
  MeterGroupTrack,
  MeterGroupIndicator,
  MeterGroupItem,
  MeterGroupItemLabel,
  MeterGroupItemValue,
]

const inGroup = (child: string) => `<div uiMeterGroup [value]="[1]">${child}</div>`
const inItem = (child: string) => inGroup(`<div uiMeterGroupItem [index]="0">${child}</div>`)

describe('MeterGroup', () => {
  itRendersParts([
    {
      name: 'MeterGroup',
      imports: parts,
      template: `<div uiMeterGroup [value]="[]" class="mt-7"></div>`,
      slot: 'meter-group',
      tag: 'div',
      className: styles.meterGroupClassName,
    },
    {
      name: 'MeterGroupLabel',
      imports: parts,
      template: inGroup(`<span uiMeterGroupLabel class="mt-7"></span>`),
      slot: 'meter-group-label',
      tag: 'span',
      className: styles.meterGroupLabelClassName,
    },
    {
      name: 'MeterGroupValue',
      imports: parts,
      template: inGroup(`<span uiMeterGroupValue class="mt-7"></span>`),
      slot: 'meter-group-value',
      tag: 'span',
      className: styles.meterGroupValueClassName,
    },
    {
      name: 'MeterGroupTrack',
      imports: parts,
      template: inGroup(`<div uiMeterGroupTrack class="mt-7"></div>`),
      slot: 'meter-group-track',
      tag: 'div',
      className: styles.meterGroupTrackClassName,
    },
    {
      name: 'MeterGroupIndicator',
      imports: parts,
      template: inGroup(`<div uiMeterGroupIndicator [index]="0" class="mt-7"></div>`),
      slot: 'meter-group-indicator',
      tag: 'div',
      className: styles.meterGroupIndicatorClassName,
    },
    {
      name: 'MeterGroupItem',
      imports: parts,
      template: inGroup(`<div uiMeterGroupItem [index]="0" class="mt-7"></div>`),
      slot: 'meter-group-item',
      tag: 'div',
      className: styles.meterGroupItemClassName,
    },
    {
      name: 'MeterGroupItemLabel',
      imports: parts,
      template: inItem(`<span uiMeterGroupItemLabel class="mt-7"></span>`),
      slot: 'meter-group-item-label',
      tag: 'span',
      className: styles.meterGroupItemLabelClassName,
    },
    {
      name: 'MeterGroupItemValue',
      imports: parts,
      template: inItem(`<span uiMeterGroupItemValue class="mt-7"></span>`),
      slot: 'meter-group-item-value',
      tag: 'span',
      className: styles.meterGroupItemValueClassName,
    },
  ])

  it('renders the Base UI group: a named group, a segment and a meter per value', async () => {
    const items = groupLabels
      .map(
        (label, index) =>
          `<div uiMeterGroupItem [index]="${index}"><span uiMeterGroupItemLabel>${label}</span><span uiMeterGroupItemValue></span></div>`,
      )
      .join('')
    await renderTemplate(
      parts,
      `<div uiMeterGroup [value]="[30, 20, 10]">
        <span uiMeterGroupLabel>Storage</span>
        <span uiMeterGroupValue></span>
        <div uiMeterGroupTrack>
          <div uiMeterGroupIndicator [index]="0"></div>
          <div uiMeterGroupIndicator [index]="1"></div>
          <div uiMeterGroupIndicator [index]="2"></div>
        </div>
        ${items}
      </div>`,
    )
    expectGroup('meter-group', 'meter', {
      root: styles.meterGroupClassName,
      label: styles.meterGroupLabelClassName,
      value: styles.meterGroupValueClassName,
      track: styles.meterGroupTrackClassName,
      indicator: styles.meterGroupIndicatorClassName,
      item: styles.meterGroupItemClassName,
      'item-label': styles.meterGroupItemLabelClassName,
      'item-value': styles.meterGroupItemValueClassName,
    })
    expect(slot('meter-group')!.hasAttribute('data-overflow')).toBe(false)
  })
})
