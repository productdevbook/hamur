import * as React from 'react'
import { expect } from 'vitest'
import { AngleSlider } from '@base-ui/react/angle-slider'
import { Field } from '@base-ui/react/field'
import { act, fireEvent, screen } from '@mui/internal-test-utils'

/**
 * Shared by the AngleSlider suite. Upstream has no circular slider: decision 56
 * (`docs/design/log/angle-slider.md`) is the spec.
 *
 * Elements are found by `data-testid`: `root`, `label`, `control`, `indicator`, `marker-{value}`,
 * `thumb`, `value`; the input is the only `slider`.
 */

/** The Control's size in CSS pixels: its centre is the pivot of every pointer test. */
export const CONTROL_SIZE = 200
export const THUMB_SIZE = 20

export interface SliderProps {
  rootProps?: Record<string, any>
  labelProps?: Record<string, any>
  controlProps?: Record<string, any>
  indicatorProps?: Record<string, any>
  thumbProps?: Record<string, any>
  valueProps?: Record<string, any>
  /** One `Marker` per value, in this order. */
  markers?: readonly number[]
  markerProps?: Record<string, any>
  valueChildren?: (formattedValue: string, value: number) => any
  /** Leaves out the `Label`. */
  noLabel?: boolean
}

/** `Basic` without its default value: a label "Rotation", a control with an indicator, the markers and a thumb, then a value. */
export function Slider(props: SliderProps) {
  const { markers = [] } = props
  return (
    <AngleSlider.Root data-testid="root" {...props.rootProps}>
      {props.noLabel ? null : (
        <AngleSlider.Label data-testid="label" {...props.labelProps}>
          Rotation
        </AngleSlider.Label>
      )}
      <AngleSlider.Control
        data-testid="control"
        style={{ width: `${CONTROL_SIZE}px`, height: `${CONTROL_SIZE}px` }}
        {...props.controlProps}
      >
        <AngleSlider.Indicator data-testid="indicator" {...props.indicatorProps} />
        {markers.map((value) => (
          <AngleSlider.Marker
            key={value}
            value={value}
            data-testid={`marker-${value}`}
            {...props.markerProps}
          />
        ))}
        <AngleSlider.Thumb
          data-testid="thumb"
          style={{ width: `${THUMB_SIZE}px`, height: `${THUMB_SIZE}px` }}
          {...props.thumbProps}
        />
      </AngleSlider.Control>
      <AngleSlider.Value data-testid="value" {...props.valueProps}>
        {props.valueChildren}
      </AngleSlider.Value>
    </AngleSlider.Root>
  )
}

/** The plan's `Basic`: `defaultValue={90}`. */
export function Basic(props: SliderProps) {
  return <Slider {...props} rootProps={{ defaultValue: 90, ...props.rootProps }} />
}

/** `step={15}`: 24 positions, the last 345. */
export function Steps(props: SliderProps) {
  return <Slider {...props} rootProps={{ step: 15, ...props.rootProps }} />
}

/** `step={7}`: 52 positions, the last 357, a gap of 3 to 360. */
export function OddStep(props: SliderProps) {
  return <Slider {...props} rootProps={{ step: 7, ...props.rootProps }} />
}

export const EIGHT_MARKERS = [0, 45, 90, 135, 180, 225, 270, 315]

/** Eight markers every 45°, value 90. */
export function Markers(props: SliderProps) {
  return <Basic markers={EIGHT_MARKERS} {...props} />
}

export const FORMATTED_OPTIONS: Intl.NumberFormatOptions = { maximumFractionDigits: 1 }

/** `format={{ maximumFractionDigits: 1 }}`, `locale="de-DE"`, `step={0.5}`, value 90.5. */
export function Formatted(props: SliderProps) {
  return (
    <Slider
      {...props}
      rootProps={{
        defaultValue: 90.5,
        step: 0.5,
        format: FORMATTED_OPTIONS,
        locale: 'de-DE',
        ...props.rootProps,
      }}
    />
  )
}

/**
 * A slider whose parent stores every emitted value and passes it back as `value`, with a button
 * that sets 180 from outside.
 */
export function Controlled(
  props: SliderProps & {
    initial: number
    onValueChange?: (value: number, details: any) => void
  },
) {
  const { initial, onValueChange, rootProps, ...other } = props
  const [value, setValue] = React.useState(initial)
  return (
    <div>
      <button type="button" data-testid="set" onClick={() => setValue(180)}>
        set
      </button>
      <Slider
        {...other}
        rootProps={{
          ...rootProps,
          value,
          onValueChange: (next: number, details: any) => {
            onValueChange?.(next, details)
            if (!details.isCanceled) {
              setValue(next)
            }
          },
        }}
      />
    </div>
  )
}

/** `name="angle"` in a `<form>`. */
export function InForm(props: SliderProps) {
  return (
    <form data-testid="form">
      <Basic {...props} rootProps={{ name: 'angle', ...props.rootProps }} />
    </form>
  )
}

/** `Field.Root` with `Field.Label` "Heading" and `Field.Description`, around `Basic` without its own label. */
export function InField(props: SliderProps & { fieldProps?: Record<string, any> }) {
  const { fieldProps, ...other } = props
  return (
    <Field.Root data-testid="field" {...fieldProps}>
      <Field.Label data-testid="field-label">Heading</Field.Label>
      <Basic noLabel {...other} />
      <Field.Description data-testid="description">Degrees from north</Field.Description>
    </Field.Root>
  )
}

/** `disabled`, with markers, in a form under `name="angle"`. */
export function Disabled(props: SliderProps) {
  return <InForm markers={[0, 180]} {...props} rootProps={{ disabled: true, ...props.rootProps }} />
}

export const byTestId = (testId: string) => screen.getByTestId(testId)
export const root = () => byTestId('root')
export const label = () => byTestId('label')
export const control = () => byTestId('control')
export const indicator = () => byTestId('indicator')
export const thumb = () => byTestId('thumb')
export const valuePart = () => byTestId('value')
export const marker = (value: number) => byTestId(`marker-${value}`)
export const input = () => screen.getByRole('slider') as HTMLInputElement

export async function focus(element: HTMLElement) {
  await act(() => element.focus())
}

export async function blur(element: HTMLElement) {
  await act(() => element.blur())
}

/** A `keydown` on the input; resolves to whether it was left unprevented. */
export async function press(key: string, init: Record<string, unknown> = {}) {
  return (await fireEvent.keyDown(input(), { key, ...init })) as boolean
}

export const submitted = () =>
  Array.from(new FormData(screen.getByTestId('form') as HTMLFormElement).entries())

/** Emitted values, in order. */
export const values = (spy: { mock: { calls: any[][] } }) => spy.mock.calls.map((call) => call[0])
export const reasons = (spy: { mock: { calls: any[][] } }) =>
  spy.mock.calls.map((call) => call[1].reason)

const DEGREE: Intl.NumberFormatOptions = { style: 'unit', unit: 'degree' }

/** The visible text, as the component formats it: `format` merged over the narrow degree unit. */
export function visibleText(
  value: number,
  format: Intl.NumberFormatOptions = {},
  locale?: Intl.LocalesArgument,
) {
  return new Intl.NumberFormat(locale, { ...DEGREE, unitDisplay: 'narrow', ...format }).format(
    value,
  )
}

/** The default value text: the long unit when the merged style is `unit`, else the visible text. */
export function valueText(
  value: number,
  format: Intl.NumberFormatOptions = {},
  locale?: Intl.LocalesArgument,
) {
  const merged: Intl.NumberFormatOptions = { ...DEGREE, unitDisplay: 'narrow', ...format }
  return new Intl.NumberFormat(
    locale,
    merged.style === 'unit' ? { ...merged, unitDisplay: 'long' } : merged,
  ).format(value)
}

/** The names of the `aria-*` attributes and `role` an element has. */
export function ariaAttributes(element: Element) {
  return element.getAttributeNames().filter((name) => name === 'role' || name.startsWith('aria-'))
}

/** Checks the inline placement on the circle of radius 50% for `angle`, to four decimals. */
export function expectPlacement(element: HTMLElement, angle: number) {
  const radians = (angle * Math.PI) / 180
  expect(element.style.getPropertyValue('position')).toBe('absolute')
  expect(element.style.getPropertyValue('translate')).toBe('-50% -50%')
  expect(element.style.getPropertyValue('left')).toMatch(/%$/)
  expect(element.style.getPropertyValue('top')).toMatch(/%$/)
  expect(Number.parseFloat(element.style.getPropertyValue('left'))).toBeCloseTo(
    50 + 50 * Math.sin(radians),
    3,
  )
  expect(Number.parseFloat(element.style.getPropertyValue('top'))).toBeCloseTo(
    50 - 50 * Math.cos(radians),
    3,
  )
}

export type PointerType = 'mouse' | 'touch' | 'pen'

/** The client point at `angle` degrees (0 at the top, clockwise) and `radius` px from the Control's centre. */
export function pointAt(angle: number, radius = 80) {
  const box = control().getBoundingClientRect()
  const radians = (angle * Math.PI) / 180
  return {
    x: box.left + box.width / 2 + radius * Math.sin(radians),
    y: box.top + box.height / 2 - radius * Math.cos(radians),
  }
}

/** The Control's centre. */
export function centre() {
  const box = control().getBoundingClientRect()
  return { x: box.left + box.width / 2, y: box.top + box.height / 2 }
}

function touches(target: Element, clientX: number, clientY: number) {
  return { changedTouches: [new Touch({ identifier: 1, target, clientX, clientY })] }
}

interface PointerOptions {
  pointerType?: PointerType
  shiftKey?: boolean
  button?: number
}

/**
 * A press, the moves and the release the way a browser sends them: pointer events, and touch
 * events too for a touch. The press goes to `target`; moves and the release go to the document.
 * Each resolves to whether the pointer event was left unprevented.
 */
export const pointer = {
  async down(target: Element, point: { x: number; y: number }, options: PointerOptions = {}) {
    const { pointerType = 'mouse', shiftKey = false, button = 0 } = options
    const unprevented = (await fireEvent.pointerDown(target, {
      pointerType,
      pointerId: 1,
      isPrimary: true,
      button,
      buttons: button === 0 ? 1 : 2,
      shiftKey,
      clientX: point.x,
      clientY: point.y,
    })) as boolean
    if (pointerType === 'touch' && button === 0) {
      await fireEvent.touchStart(target, { ...touches(target, point.x, point.y), shiftKey })
    }
    return unprevented
  },
  async move(point: { x: number; y: number }, options: PointerOptions = {}) {
    const { pointerType = 'mouse', shiftKey = false } = options
    await fireEvent.pointerMove(document.body, {
      pointerType,
      pointerId: 1,
      isPrimary: true,
      buttons: 1,
      shiftKey,
      clientX: point.x,
      clientY: point.y,
    })
    if (pointerType === 'touch') {
      await fireEvent.touchMove(document.body, {
        ...touches(document.body, point.x, point.y),
        shiftKey,
      })
    }
  },
  async up(point: { x: number; y: number }, options: PointerOptions = {}) {
    const { pointerType = 'mouse' } = options
    await fireEvent.pointerUp(document.body, {
      pointerType,
      pointerId: 1,
      isPrimary: true,
      button: 0,
      buttons: 0,
      clientX: point.x,
      clientY: point.y,
    })
    if (pointerType === 'touch') {
      await fireEvent.touchEnd(document.body, touches(document.body, point.x, point.y))
    }
  },
  async press(target: Element, point: { x: number; y: number }, options: PointerOptions = {}) {
    const unprevented = await pointer.down(target, point, options)
    await pointer.up(point, options)
    return unprevented
  },
}
