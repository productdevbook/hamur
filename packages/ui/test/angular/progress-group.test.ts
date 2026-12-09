// The directives are compiled just in time (vitest.angular.config.mts), which needs the compiler.
import '@angular/compiler'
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
} from '../../angular/progress-group/progress-group.ts'
import * as meter from '../../styles/meter-group.ts'
import * as styles from '../../styles/progress-group.ts'
import { expectGroup, groupLabels } from '../range-group-fixture.ts'
import { itRendersParts, renderTemplate, slot } from './parts.ts'
import { unmountAll } from './render.ts'

afterEach(unmountAll)

const parts = [
  ProgressGroup,
  ProgressGroupLabel,
  ProgressGroupValue,
  ProgressGroupTrack,
  ProgressGroupIndicator,
  ProgressGroupItem,
  ProgressGroupItemLabel,
  ProgressGroupItemValue,
]

const inGroup = (child: string) => `<div uiProgressGroup [value]="[1]">${child}</div>`
const inItem = (child: string) => inGroup(`<div uiProgressGroupItem [index]="0">${child}</div>`)

describe('ProgressGroup', () => {
  itRendersParts([
    {
      name: 'ProgressGroup',
      imports: parts,
      template: `<div uiProgressGroup [value]="[]" class="mt-7"></div>`,
      slot: 'progress-group',
      tag: 'div',
      className: styles.progressGroupClassName,
    },
    {
      name: 'ProgressGroupLabel',
      imports: parts,
      template: inGroup(`<span uiProgressGroupLabel class="mt-7"></span>`),
      slot: 'progress-group-label',
      tag: 'span',
      className: styles.progressGroupLabelClassName,
    },
    {
      name: 'ProgressGroupValue',
      imports: parts,
      template: inGroup(`<span uiProgressGroupValue class="mt-7"></span>`),
      slot: 'progress-group-value',
      tag: 'span',
      className: styles.progressGroupValueClassName,
    },
    {
      name: 'ProgressGroupTrack',
      imports: parts,
      template: inGroup(`<div uiProgressGroupTrack class="mt-7"></div>`),
      slot: 'progress-group-track',
      tag: 'div',
      className: styles.progressGroupTrackClassName,
    },
    {
      name: 'ProgressGroupIndicator',
      imports: parts,
      template: inGroup(`<div uiProgressGroupIndicator [index]="0" class="mt-7"></div>`),
      slot: 'progress-group-indicator',
      tag: 'div',
      className: styles.progressGroupIndicatorClassName,
    },
    {
      name: 'ProgressGroupItem',
      imports: parts,
      template: inGroup(`<div uiProgressGroupItem [index]="0" class="mt-7"></div>`),
      slot: 'progress-group-item',
      tag: 'div',
      className: styles.progressGroupItemClassName,
    },
    {
      name: 'ProgressGroupItemLabel',
      imports: parts,
      template: inItem(`<span uiProgressGroupItemLabel class="mt-7"></span>`),
      slot: 'progress-group-item-label',
      tag: 'span',
      className: styles.progressGroupItemLabelClassName,
    },
    {
      name: 'ProgressGroupItemValue',
      imports: parts,
      template: inItem(`<span uiProgressGroupItemValue class="mt-7"></span>`),
      slot: 'progress-group-item-value',
      tag: 'span',
      className: styles.progressGroupItemValueClassName,
    },
  ])

  it('renders the Base UI group: a named group, a segment and a progress bar per value', async () => {
    const items = groupLabels
      .map(
        (label, index) =>
          `<div uiProgressGroupItem [index]="${index}"><span uiProgressGroupItemLabel>${label}</span><span uiProgressGroupItemValue></span></div>`,
      )
      .join('')
    await renderTemplate(
      parts,
      `<div uiProgressGroup [value]="[30, 20, 10]">
        <span uiProgressGroupLabel>Storage</span>
        <span uiProgressGroupValue></span>
        <div uiProgressGroupTrack>
          <div uiProgressGroupIndicator [index]="0"></div>
          <div uiProgressGroupIndicator [index]="1"></div>
          <div uiProgressGroupIndicator [index]="2"></div>
        </div>
        ${items}
      </div>`,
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
