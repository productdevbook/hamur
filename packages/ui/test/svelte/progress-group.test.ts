import { afterEach, describe, expect, it } from 'vitest'
import * as meter from '../../styles/meter-group.ts'
import * as styles from '../../styles/progress-group.ts'
import { cn } from '../../styles/utils.ts'
import {
  ProgressGroup,
  ProgressGroupIndicator,
  ProgressGroupItem,
  ProgressGroupLabel,
  ProgressGroupTrack,
  ProgressGroupValue,
} from '../../svelte/progress-group'
import { expectGroup } from '../range-group-fixture.ts'
import ProgressGroupFixture from './fixtures/ProgressGroupFixture.svelte'
import { mount, unmountAll } from './mount.ts'
import { itRendersParts, slot } from './parts.ts'

afterEach(unmountAll)

const inGroup = { Component: ProgressGroup, props: { value: [1] } }

describe('ProgressGroup', () => {
  itRendersParts([
    {
      name: 'ProgressGroup',
      Component: ProgressGroup,
      props: { value: [] },
      slot: 'progress-group',
      tag: 'div',
      className: styles.progressGroupClassName,
    },
    {
      name: 'ProgressGroupLabel',
      Component: ProgressGroupLabel,
      wrap: inGroup,
      slot: 'progress-group-label',
      tag: 'span',
      className: styles.progressGroupLabelClassName,
    },
    {
      name: 'ProgressGroupValue',
      Component: ProgressGroupValue,
      wrap: inGroup,
      slot: 'progress-group-value',
      tag: 'span',
      className: styles.progressGroupValueClassName,
    },
    {
      name: 'ProgressGroupTrack',
      Component: ProgressGroupTrack,
      wrap: inGroup,
      slot: 'progress-group-track',
      tag: 'div',
      className: styles.progressGroupTrackClassName,
    },
    {
      name: 'ProgressGroupIndicator',
      Component: ProgressGroupIndicator,
      props: { index: 0 },
      wrap: inGroup,
      slot: 'progress-group-indicator',
      tag: 'div',
      className: styles.progressGroupIndicatorClassName,
    },
    {
      name: 'ProgressGroupItem',
      Component: ProgressGroupItem,
      props: { index: 0 },
      wrap: inGroup,
      slot: 'progress-group-item',
      tag: 'div',
      className: styles.progressGroupItemClassName,
    },
  ])

  it('renders the Base UI group: a named group, a segment and a progress bar per value', async () => {
    await mount(ProgressGroupFixture, {})
    expectGroup('progress-group', 'progressbar', {
      root: styles.progressGroupClassName,
      label: styles.progressGroupLabelClassName,
      value: styles.progressGroupValueClassName,
      track: styles.progressGroupTrackClassName,
      indicator: styles.progressGroupIndicatorClassName,
      item: styles.progressGroupItemClassName,
      'item-label': styles.progressGroupItemLabelClassName,
      'item-value': styles.progressGroupItemValueClassName,
    })
    expect(slot('progress-group')!.hasAttribute('data-progressing')).toBe(true)
  })

  it('puts class last on ProgressGroupItemLabel and ProgressGroupItemValue', async () => {
    await mount(ProgressGroupFixture, { itemClass: 'mt-7' })
    expect(slot('progress-group-item-label')!.getAttribute('class')).toBe(
      cn(styles.progressGroupItemLabelClassName, 'mt-7'),
    )
    expect(slot('progress-group-item-value')!.getAttribute('class')).toBe(
      cn(styles.progressGroupItemValueClassName, 'mt-7'),
    )
  })
  it('takes Meter Group classes for every part', () => {
    expect(Object.values(styles)).toEqual(Object.values(meter))
  })
})
