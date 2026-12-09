import type * as React from 'react'
import { afterEach, describe, expect, it } from 'vitest'
import {
  ProgressGroup,
  ProgressGroupIndicator,
  ProgressGroupItem,
  ProgressGroupItemLabel,
  ProgressGroupItemValue,
  ProgressGroupLabel,
  ProgressGroupTrack,
  ProgressGroupValue,
} from '../../react/progress-group.tsx'
import * as meter from '../../styles/meter-group.ts'
import * as styles from '../../styles/progress-group.ts'
import { expectGroup, groupLabels, groupValue } from '../range-group-fixture.ts'
import { itRendersParts, slot } from './parts.tsx'
import { cleanup, render } from './render.tsx'

afterEach(cleanup)

// The Item after the child names the one value, so the root has nothing to warn about.
const inGroup = (child: React.ReactElement) => (
  <ProgressGroup value={[1]}>
    {child}
    <ProgressGroupItem index={0} />
  </ProgressGroup>
)
const inItem = (child: React.ReactElement) =>
  inGroup(<ProgressGroupItem index={0}>{child}</ProgressGroupItem>)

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
    {
      name: 'ProgressGroupItemLabel',
      Component: ProgressGroupItemLabel,
      wrap: inItem,
      slot: 'progress-group-item-label',
      tag: 'span',
      className: styles.progressGroupItemLabelClassName,
    },
    {
      name: 'ProgressGroupItemValue',
      Component: ProgressGroupItemValue,
      wrap: inItem,
      slot: 'progress-group-item-value',
      tag: 'span',
      className: styles.progressGroupItemValueClassName,
    },
  ])

  it('renders the Base UI group: a named group, a segment and a progress bar per value', async () => {
    await render(
      <ProgressGroup value={groupValue}>
        <ProgressGroupLabel>Storage</ProgressGroupLabel>
        <ProgressGroupValue />
        <ProgressGroupTrack>
          {groupValue.map((_, index) => (
            <ProgressGroupIndicator key={index} index={index} />
          ))}
        </ProgressGroupTrack>
        {groupLabels.map((label, index) => (
          <ProgressGroupItem key={label} index={index}>
            <ProgressGroupItemLabel>{label}</ProgressGroupItemLabel>
            <ProgressGroupItemValue />
          </ProgressGroupItem>
        ))}
      </ProgressGroup>,
    )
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

  it('takes Meter Group classes for every part', () => {
    expect(Object.values(styles)).toEqual(Object.values(meter))
  })
})
