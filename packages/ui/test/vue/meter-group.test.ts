import { h } from 'vue'
import type { VNode } from 'vue'
import { afterEach, describe, expect, it } from 'vitest'
import * as styles from '../../styles/meter-group.ts'
import {
  MeterGroup,
  MeterGroupIndicator,
  MeterGroupItem,
  MeterGroupItemLabel,
  MeterGroupItemValue,
  MeterGroupLabel,
  MeterGroupTrack,
  MeterGroupValue,
} from '../../vue/meter-group'
import { expectGroup, groupLabels, groupValue } from '../range-group-fixture.ts'
import { unmountAll } from './mount.ts'
import { itRendersParts, render, slot } from './parts.ts'

afterEach(unmountAll)

const inGroup = (child: VNode) => h(MeterGroup, { value: [1] }, () => child)
const inItem = (child: VNode) => inGroup(h(MeterGroupItem, { index: 0 }, () => child))

describe('MeterGroup', () => {
  itRendersParts([
    {
      name: 'MeterGroup',
      Component: MeterGroup,
      props: { value: [] },
      slot: 'meter-group',
      tag: 'div',
      className: styles.meterGroupClassName,
    },
    {
      name: 'MeterGroupLabel',
      Component: MeterGroupLabel,
      wrap: inGroup,
      slot: 'meter-group-label',
      tag: 'span',
      className: styles.meterGroupLabelClassName,
    },
    {
      name: 'MeterGroupValue',
      Component: MeterGroupValue,
      wrap: inGroup,
      slot: 'meter-group-value',
      tag: 'span',
      className: styles.meterGroupValueClassName,
    },
    {
      name: 'MeterGroupTrack',
      Component: MeterGroupTrack,
      wrap: inGroup,
      slot: 'meter-group-track',
      tag: 'div',
      className: styles.meterGroupTrackClassName,
    },
    {
      name: 'MeterGroupIndicator',
      Component: MeterGroupIndicator,
      props: { index: 0 },
      wrap: inGroup,
      slot: 'meter-group-indicator',
      tag: 'div',
      className: styles.meterGroupIndicatorClassName,
    },
    {
      name: 'MeterGroupItem',
      Component: MeterGroupItem,
      props: { index: 0 },
      wrap: inGroup,
      slot: 'meter-group-item',
      tag: 'div',
      className: styles.meterGroupItemClassName,
    },
    {
      name: 'MeterGroupItemLabel',
      Component: MeterGroupItemLabel,
      wrap: inItem,
      slot: 'meter-group-item-label',
      tag: 'span',
      className: styles.meterGroupItemLabelClassName,
    },
    {
      name: 'MeterGroupItemValue',
      Component: MeterGroupItemValue,
      wrap: inItem,
      slot: 'meter-group-item-value',
      tag: 'span',
      className: styles.meterGroupItemValueClassName,
    },
  ])

  it('renders the Base UI group: a named group, a segment and a meter per value', async () => {
    await render(() =>
      h(MeterGroup, { value: groupValue }, () => [
        h(MeterGroupLabel, null, () => 'Storage'),
        h(MeterGroupValue),
        h(MeterGroupTrack, null, () =>
          groupValue.map((_, index) => h(MeterGroupIndicator, { index })),
        ),
        ...groupLabels.map((label, index) =>
          h(MeterGroupItem, { index }, () => [
            h(MeterGroupItemLabel, null, () => label),
            h(MeterGroupItemValue),
          ]),
        ),
      ]),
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
