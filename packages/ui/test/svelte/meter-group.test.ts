import { afterEach, describe, expect, it } from 'vitest'
import * as styles from '../../styles/meter-group.ts'
import { cn } from '../../styles/utils.ts'
import {
  MeterGroup,
  MeterGroupIndicator,
  MeterGroupItem,
  MeterGroupLabel,
  MeterGroupTrack,
  MeterGroupValue,
} from '../../svelte/meter-group'
import { expectGroup } from '../range-group-fixture.ts'
import MeterGroupFixture from './fixtures/MeterGroupFixture.svelte'
import { mount, unmountAll } from './mount.ts'
import { itRendersParts, slot } from './parts.ts'

afterEach(unmountAll)

const inGroup = { Component: MeterGroup, props: { value: [1] } }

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
  ])

  it('renders the Base UI group: a named group, a segment and a meter per value', async () => {
    await mount(MeterGroupFixture, {})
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

  it('puts class last on MeterGroupItemLabel and MeterGroupItemValue', async () => {
    await mount(MeterGroupFixture, { itemClass: 'mt-7' })
    expect(slot('meter-group-item-label')!.getAttribute('class')).toBe(
      cn(styles.meterGroupItemLabelClassName, 'mt-7'),
    )
    expect(slot('meter-group-item-value')!.getAttribute('class')).toBe(
      cn(styles.meterGroupItemValueClassName, 'mt-7'),
    )
  })
})
