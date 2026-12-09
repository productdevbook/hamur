import type * as React from 'react'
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
} from '../../react/meter-group.tsx'
import * as styles from '../../styles/meter-group.ts'
import { expectGroup, groupLabels, groupValue } from '../range-group-fixture.ts'
import { itRendersParts, slot } from './parts.tsx'
import { cleanup, render } from './render.tsx'

afterEach(cleanup)

// The Item after the child names the one value, so the root has nothing to warn about.
const inGroup = (child: React.ReactElement) => (
  <MeterGroup value={[1]}>
    {child}
    <MeterGroupItem index={0} />
  </MeterGroup>
)
const inItem = (child: React.ReactElement) =>
  inGroup(<MeterGroupItem index={0}>{child}</MeterGroupItem>)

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
    await render(
      <MeterGroup value={groupValue}>
        <MeterGroupLabel>Storage</MeterGroupLabel>
        <MeterGroupValue />
        <MeterGroupTrack>
          {groupValue.map((_, index) => (
            <MeterGroupIndicator key={index} index={index} />
          ))}
        </MeterGroupTrack>
        {groupLabels.map((label, index) => (
          <MeterGroupItem key={label} index={index}>
            <MeterGroupItemLabel>{label}</MeterGroupItemLabel>
            <MeterGroupItemValue />
          </MeterGroupItem>
        ))}
      </MeterGroup>,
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
