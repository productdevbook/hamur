import * as React from 'react'
import { MeterGroup } from '@base-ui/react/meter-group'
import { screen } from '@mui/internal-test-utils'
import { expect } from 'vitest'

/**
 * Shared by the MeterGroup suite. Upstream has no group of meters: decision 55
 * (`docs/design/log/meter-group.md`) is the spec.
 *
 * Elements are found by `data-testid`: `root`, `label`, `value` (the total), `track`,
 * `indicator-{i}`, `item-{i}`, `item-label-{i}`, `item-value-{i}`, where `i` is the `index` prop.
 */

export const STORAGE_VALUE = [20, 40, 10]
export const STORAGE_NAMES = ['Apps', 'Photos', 'System']

export interface GroupProps {
  value: readonly number[]
  /** The `ItemLabel` text of each index; `Item {i}` when left out. */
  names?: readonly string[]
  rootProps?: Record<string, any>
  /** Props of the `Item` (and its `Indicator`) by index. */
  itemProps?: Record<number, Record<string, any>>
  indicatorProps?: Record<number, Record<string, any>>
  itemLabelProps?: Record<number, Record<string, any>>
  labelProps?: Record<string, any>
  valueProps?: Record<string, any>
  trackProps?: Record<string, any>
  itemValueProps?: Record<string, any>
  /** The `Item` order in the DOM, by index; `value`'s order when left out. */
  order?: readonly number[]
  /** Leaves out the group `Label`. */
  noLabel?: boolean
  /** Leaves out the `ItemLabel`s. */
  noItemLabels?: boolean
  /** The group label's text. */
  label?: string
}

/** A label, the total, a track with one indicator per entry, then one item per entry. */
export function Group(props: GroupProps) {
  const indices = props.value.map((_, index) => index)
  const order = props.order ?? indices
  return (
    <MeterGroup.Root value={props.value} data-testid="root" {...props.rootProps}>
      {props.noLabel ? null : (
        <MeterGroup.Label data-testid="label" {...props.labelProps}>
          {props.label ?? 'Storage'}
        </MeterGroup.Label>
      )}
      <MeterGroup.Value data-testid="value" {...props.valueProps} />
      <MeterGroup.Track data-testid="track" {...props.trackProps}>
        {indices.map((index) => (
          <MeterGroup.Indicator
            key={index}
            index={index}
            data-testid={`indicator-${index}`}
            {...props.indicatorProps?.[index]}
          />
        ))}
      </MeterGroup.Track>
      {order.map((index) => (
        <MeterGroup.Item
          key={index}
          index={index}
          data-testid={`item-${index}`}
          {...props.itemProps?.[index]}
        >
          {props.noItemLabels ? null : (
            <MeterGroup.ItemLabel
              data-testid={`item-label-${index}`}
              {...props.itemLabelProps?.[index]}
            >
              {props.names?.[index] ?? `Item ${index}`}
            </MeterGroup.ItemLabel>
          )}
          <MeterGroup.ItemValue data-testid={`item-value-${index}`} {...props.itemValueProps} />
        </MeterGroup.Item>
      ))}
    </MeterGroup.Root>
  )
}

/** `[20, 40, 10]` of 256: the API's example markup. */
export function Storage(props: Omit<GroupProps, 'value'> & { value?: readonly number[] }) {
  return (
    <Group
      value={STORAGE_VALUE}
      names={STORAGE_NAMES}
      {...props}
      rootProps={{ max: 256, ...props.rootProps }}
    />
  )
}

/** `[1, 1, 1]` of 3: thirds that do not round. */
export function Thirds() {
  return <Group value={[1, 1, 1]} rootProps={{ max: 3 }} />
}

/** `[60, 60]` of 100: a total of 120. */
export function Overflow(props: Omit<GroupProps, 'value'>) {
  return <Group value={[60, 60]} names={['Rent', 'Food']} label="Budget" {...props} />
}

/** `[0, 30, 0]` of 100. */
export function WithZero() {
  return <Group value={[0, 30, 0]} />
}

export const FORMATTED_OPTIONS: Intl.NumberFormatOptions = {
  style: 'unit',
  unit: 'gigabyte',
  maximumFractionDigits: 1,
}

/** `[20.5, 40, 10]` of 256, formatted in gigabytes with `locale="de-DE"`. */
export function Formatted() {
  return (
    <Group
      value={[20.5, 40, 10]}
      names={STORAGE_NAMES}
      rootProps={{ max: 256, format: FORMATTED_OPTIONS, locale: 'de-DE' }}
    />
  )
}

/** The visually hidden style an app gives the items when it shows no legend (row 12). */
export const VISUALLY_HIDDEN: Record<string, string> = {
  position: 'absolute',
  width: '1px',
  height: '1px',
  overflow: 'hidden',
  clipPath: 'inset(50%)',
  whiteSpace: 'nowrap',
}

/** `Storage` with every item visually hidden through its `style` prop. */
export function HiddenItems() {
  return (
    <Storage
      itemProps={{
        0: { style: VISUALLY_HIDDEN },
        1: { style: VISUALLY_HIDDEN },
        2: { style: VISUALLY_HIDDEN },
      }}
    />
  )
}

/** `value={[]}`. */
export function Empty() {
  return <Group value={[]} />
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

/** `start` and `size` of an indicator's variables, as written. */
export function variables(element: HTMLElement) {
  return {
    start: element.style.getPropertyValue('--meter-group-indicator-start'),
    size: element.style.getPropertyValue('--meter-group-indicator-size'),
  }
}

/** `[start, size]` of each indicator's variables, as numbers. */
export function shares(elements: HTMLElement[]) {
  return elements.map((element) => {
    const { start, size } = variables(element)
    return [Number.parseFloat(start), Number.parseFloat(size)]
  })
}

/**
 * Compares the shares to ten decimals: close enough to tell any rounding apart, while leaving the
 * order of the division and the multiplication by 100 to the implementation.
 */
export function expectShares(elements: HTMLElement[], expected: Array<[number, number]>) {
  const actual = shares(elements)
  expect(actual).toHaveLength(expected.length)
  expected.forEach(([start, size], index) => {
    expect(actual[index][0]).toBeCloseTo(start, 10)
    expect(actual[index][1]).toBeCloseTo(size, 10)
  })
}

/** The names of the `aria-*` attributes and `role` an element has. */
export function ariaAttributes(element: Element) {
  return element.getAttributeNames().filter((name) => name === 'role' || name.startsWith('aria-'))
}

/** The runtime default locale's percentage, as the component formats a share of `max`. */
export function percent(ratio: number) {
  return new Intl.NumberFormat(undefined, { style: 'percent' }).format(ratio)
}
