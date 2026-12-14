import * as React from 'react'
import { ImageCompare } from '@base-ui/react/image-compare'
import { act, fireEvent, screen } from '@mui/internal-test-utils'

/**
 * Shared by the ImageCompare suite. Upstream has no comparison component: the decision of
 * `docs/design/log/image-compare-research.md` is the spec.
 *
 * Elements are found by `data-testid`: `root`, `before`, `after`, `divider`, `handle`; the input is
 * the only `slider`.
 */

/** The Root's size in CSS pixels: every pointer point is computed from its box. */
export const WIDTH = 200
export const HEIGHT = 100

export interface CompareProps {
  rootProps?: Record<string, any>
  beforeProps?: Record<string, any>
  afterProps?: Record<string, any>
  dividerProps?: Record<string, any>
  handleProps?: Record<string, any>
  /** Content of the After layer, after its text. */
  afterChildren?: React.ReactNode
}

/** Two layers with text, the Divider and the Handle named "Comparison", 200 by 100 pixels. */
export function Compare(props: CompareProps) {
  return (
    <ImageCompare.Root
      data-testid="root"
      style={{ width: `${WIDTH}px`, height: `${HEIGHT}px` }}
      {...props.rootProps}
    >
      <ImageCompare.Before data-testid="before" {...props.beforeProps}>
        Before
      </ImageCompare.Before>
      <ImageCompare.After data-testid="after" {...props.afterProps}>
        After
        {props.afterChildren}
      </ImageCompare.After>
      <ImageCompare.Divider data-testid="divider" {...props.dividerProps} />
      <ImageCompare.Handle
        data-testid="handle"
        aria-label="Comparison"
        style={{ width: '20px', height: '20px' }}
        {...props.handleProps}
      />
    </ImageCompare.Root>
  )
}

/**
 * A comparison whose parent stores every emitted value and passes it back as `value`, with a
 * button that sets 80 from outside.
 */
export function Controlled(
  props: CompareProps & {
    initial: number
    onValueChange?: (value: number, details: any) => void
  },
) {
  const { initial, onValueChange, rootProps, ...other } = props
  const [value, setValue] = React.useState(initial)
  return (
    <div>
      <button type="button" data-testid="set" onClick={() => setValue(80)}>
        set
      </button>
      <Compare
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

export const byTestId = (testId: string) => screen.getByTestId(testId)
export const root = () => byTestId('root')
export const before = () => byTestId('before')
export const after = () => byTestId('after')
export const divider = () => byTestId('divider')
export const handle = () => byTestId('handle')
export const input = () => screen.getByRole('slider') as HTMLInputElement

export async function focus(element: HTMLElement) {
  await act(() => element.focus())
}

/** A `keydown` on the input; resolves to whether it was left unprevented. */
export async function press(key: string, init: Record<string, unknown> = {}) {
  return (await fireEvent.keyDown(input(), { key, ...init })) as boolean
}

/** Emitted values, in order. */
export const values = (spy: { mock: { calls: any[][] } }) => spy.mock.calls.map((call) => call[0])
export const reasons = (spy: { mock: { calls: any[][] } }) =>
  spy.mock.calls.map((call) => call[1].reason)

/** The default value text: the percent spelled with the long unit. */
export function valueText(value: number, locale?: Intl.LocalesArgument) {
  return new Intl.NumberFormat(locale, {
    style: 'unit',
    unit: 'percent',
    unitDisplay: 'long',
  }).format(value)
}

/** The formatted value `getAriaValueText` receives. */
export function formattedValue(value: number, locale?: Intl.LocalesArgument) {
  return new Intl.NumberFormat(locale, { style: 'unit', unit: 'percent' }).format(value)
}

/** The names of the `aria-*` attributes and `role` an element has. */
export function ariaAttributes(element: Element) {
  return element.getAttributeNames().filter((name) => name === 'role' || name.startsWith('aria-'))
}

export type PointerType = 'mouse' | 'touch' | 'pen'

/** The client point at `percent` of the Root along the x axis and `cross` percent across it. */
export function pointAt(percent: number, cross = 50) {
  const box = root().getBoundingClientRect()
  return {
    x: box.left + (box.width * percent) / 100,
    y: box.top + (box.height * cross) / 100,
  }
}

/** The client point at `percent` of the Root down the y axis. */
export function pointDown(percent: number, cross = 50) {
  const box = root().getBoundingClientRect()
  return {
    x: box.left + (box.width * cross) / 100,
    y: box.top + (box.height * percent) / 100,
  }
}

interface PointerOptions {
  pointerType?: PointerType
  button?: number
  buttons?: number
}

/**
 * A press, the moves and the release the way a browser sends them. The press goes to `target`;
 * moves, the release and a cancel go to the document. Each resolves to whether the pointer event
 * was left unprevented.
 */
export const pointer = {
  async down(target: Element, point: { x: number; y: number }, options: PointerOptions = {}) {
    const { pointerType = 'mouse', button = 0 } = options
    return (await fireEvent.pointerDown(target, {
      pointerType,
      pointerId: 1,
      isPrimary: true,
      button,
      buttons: button === 0 ? 1 : 2,
      clientX: point.x,
      clientY: point.y,
    })) as boolean
  },
  async move(point: { x: number; y: number }, options: PointerOptions = {}) {
    const { pointerType = 'mouse', buttons = 1 } = options
    await fireEvent.pointerMove(document.body, {
      pointerType,
      pointerId: 1,
      isPrimary: true,
      buttons,
      clientX: point.x,
      clientY: point.y,
    })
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
  },
  async press(target: Element, point: { x: number; y: number }, options: PointerOptions = {}) {
    const unprevented = await pointer.down(target, point, options)
    await pointer.up(point, options)
    return unprevented
  },
  async cancel(options: PointerOptions = {}) {
    const { pointerType = 'touch' } = options
    await fireEvent.pointerCancel(document.body, { pointerType, pointerId: 1, isPrimary: true })
  },
  /** A mouse moving over `target` with no button held. */
  async hover(
    target: Element,
    point: { x: number; y: number },
    pointerType: PointerType = 'mouse',
  ) {
    await fireEvent.pointerMove(target, {
      pointerType,
      pointerId: 1,
      isPrimary: true,
      buttons: 0,
      clientX: point.x,
      clientY: point.y,
    })
  },
  async leave(target: Element, pointerType: PointerType = 'mouse') {
    await fireEvent.pointerLeave(target, { pointerType, pointerId: 1, isPrimary: true })
  },
}
