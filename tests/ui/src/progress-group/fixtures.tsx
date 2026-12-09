import * as React from 'react'
import { ProgressGroup } from '@base-ui/react/progress-group'
import { screen } from '@mui/internal-test-utils'
import { expect } from 'vitest'

/**
 * Shared by the ProgressGroup suite. Upstream has no group of progress bars: decision 55
 * (`docs/design/log/meter-group.md`) is the spec.
 *
 * Elements are found by `data-testid`: `root`, `label`, `value` (the total), `track`,
 * `indicator-{i}`, `item-{i}`, `item-label-{i}`, `item-value-{i}`, where `i` is the `index` prop.
 * The item count follows `count` (the entries of `value` when it is an array).
 */

export const TASK_NAMES = ['Uploaded', 'Processing', 'Failed']

export interface GroupProps {
  value: readonly number[] | null
  /** The number of items and indicators; `value.length` when `value` is an array. */
  count?: number
  names?: readonly string[]
  rootProps?: Record<string, any>
  itemProps?: Record<number, Record<string, any>>
  indicatorProps?: Record<number, Record<string, any>>
  labelProps?: Record<string, any>
  valueProps?: Record<string, any>
  itemValueProps?: Record<string, any>
}

/** A label, the total, a track with one indicator per entry, then one item per entry. */
export function Group(props: GroupProps) {
  const count = props.count ?? props.value?.length ?? 0
  const indices = Array.from({ length: count }, (_, index) => index)
  return (
    <ProgressGroup.Root value={props.value} data-testid="root" {...props.rootProps}>
      <ProgressGroup.Label data-testid="label" {...props.labelProps}>
        Files
      </ProgressGroup.Label>
      <ProgressGroup.Value data-testid="value" {...props.valueProps} />
      <ProgressGroup.Track data-testid="track">
        {indices.map((index) => (
          <ProgressGroup.Indicator
            key={index}
            index={index}
            data-testid={`indicator-${index}`}
            {...props.indicatorProps?.[index]}
          />
        ))}
      </ProgressGroup.Track>
      {indices.map((index) => (
        <ProgressGroup.Item
          key={index}
          index={index}
          data-testid={`item-${index}`}
          {...props.itemProps?.[index]}
        >
          <ProgressGroup.ItemLabel data-testid={`item-label-${index}`}>
            {props.names?.[index] ?? TASK_NAMES[index] ?? `Item ${index}`}
          </ProgressGroup.ItemLabel>
          <ProgressGroup.ItemValue data-testid={`item-value-${index}`} {...props.itemValueProps} />
        </ProgressGroup.Item>
      ))}
    </ProgressGroup.Root>
  )
}

/** `[80, 5, 3]` of 100: still progressing. */
export function Tasks(props: Omit<GroupProps, 'value'> & { value?: readonly number[] | null }) {
  return <Group value={[80, 5, 3]} {...props} />
}

/** `null` with three items: indeterminate. */
export function Indeterminate(props: Omit<GroupProps, 'value'>) {
  return <Group value={null} count={3} {...props} />
}

/** `[90, 10]` of 100: complete. */
export function Done(props: Omit<GroupProps, 'value'>) {
  return <Group value={[90, 10]} {...props} />
}

export const byTestId = (testId: string) => screen.getByTestId(testId)
export const root = () => byTestId('root')
export const label = () => byTestId('label')
export const total = () => byTestId('value')
export const track = () => byTestId('track')
export const indicator = (index: number) => byTestId(`indicator-${index}`)
export const item = (index: number) => byTestId(`item-${index}`)
export const itemLabel = (index: number) => byTestId(`item-label-${index}`)
export const itemValue = (index: number) => byTestId(`item-value-${index}`)
export const indicators = () =>
  Array.from(document.querySelectorAll<HTMLElement>('[data-testid^="indicator-"]'))

/** Every part of an indexed group, `ItemLabel` and `ItemValue` included. */
export function everyPart(count: number) {
  const indices = Array.from({ length: count }, (_, index) => index)
  return [
    root(),
    label(),
    total(),
    track(),
    ...indices.flatMap((index) => [
      indicator(index),
      item(index),
      itemLabel(index),
      itemValue(index),
    ]),
  ]
}

export function variables(element: HTMLElement) {
  return {
    start: element.style.getPropertyValue('--progress-group-indicator-start'),
    size: element.style.getPropertyValue('--progress-group-indicator-size'),
  }
}

/** Compares the variables to ten decimals, as the MeterGroup suite does. */
export function expectShares(elements: HTMLElement[], expected: Array<[number, number]>) {
  expect(elements).toHaveLength(expected.length)
  expected.forEach(([start, size], index) => {
    const actual = variables(elements[index])
    expect(Number.parseFloat(actual.start)).toBeCloseTo(start, 10)
    expect(Number.parseFloat(actual.size)).toBeCloseTo(size, 10)
  })
}

export function ariaAttributes(element: Element) {
  return element.getAttributeNames().filter((name) => name === 'role' || name.startsWith('aria-'))
}

export function percent(ratio: number) {
  return new Intl.NumberFormat(undefined, { style: 'percent' }).format(ratio)
}

export const STATUSES = ['progressing', 'complete', 'indeterminate'] as const

/** The status attributes an element has, by name without `data-`. */
export function statusesOf(element: Element) {
  return STATUSES.filter((status) => element.hasAttribute(`data-${status}`))
}
