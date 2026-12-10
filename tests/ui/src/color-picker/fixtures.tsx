import * as React from 'react'
import { vi } from 'vitest'
import { ColorPicker } from '@base-ui/react/color-picker'
import { ColorSwatchPicker } from '@base-ui/react/color-swatch-picker'
import { act, fireEvent, screen } from '@mui/internal-test-utils'

/**
 * Shared by the ColorPicker suites. `BLUE` is hsv(210 50% 80%): every channel of it and of the
 * colors one key press away is an integer, so the expected strings below are exact.
 */
export const BLUE = '#6699cc'

export type Part =
  | 'area'
  | 'hue'
  | 'alpha'
  | 'saturation'
  | 'wheel'
  | 'input'
  | 'red'
  | 'saturation-input'
  | 'swatch'
  | 'value'
  | 'eye-dropper'
  | 'swatches'

export const SWATCHES = ['#ff0000', '#00ff00', BLUE]

export interface PartsProps {
  parts?: Part[]
  partProps?: Record<string, Record<string, any>>
  valueChildren?: (value: string | null, color: any) => any
}

/** The editor parts, in this order, each with a `data-testid` of its part name. */
export function Parts(props: PartsProps) {
  const { parts = ['area', 'hue', 'input'], partProps = {}, valueChildren } = props
  const has = (part: Part) => parts.includes(part)
  return (
    <>
      {has('area') ? (
        <ColorPicker.Area data-testid="area" {...partProps.area}>
          <ColorPicker.AreaThumb data-testid="area-thumb" {...partProps.areaThumb} />
        </ColorPicker.Area>
      ) : null}
      {has('hue') ? (
        <ColorPicker.ChannelSlider channel="hue" data-testid="hue" {...partProps.hue}>
          <ColorPicker.ChannelSliderThumb data-testid="hue-thumb" {...partProps.hueThumb} />
        </ColorPicker.ChannelSlider>
      ) : null}
      {has('saturation') ? (
        <ColorPicker.ChannelSlider channel="saturation" data-testid="saturation">
          <ColorPicker.ChannelSliderThumb data-testid="saturation-thumb" />
        </ColorPicker.ChannelSlider>
      ) : null}
      {has('alpha') ? (
        <ColorPicker.ChannelSlider channel="alpha" data-testid="alpha" {...partProps.alpha}>
          <ColorPicker.ChannelSliderThumb data-testid="alpha-thumb" />
        </ColorPicker.ChannelSlider>
      ) : null}
      {has('wheel') ? (
        <ColorPicker.Wheel data-testid="wheel" {...partProps.wheel}>
          <ColorPicker.WheelThumb data-testid="wheel-thumb" />
        </ColorPicker.Wheel>
      ) : null}
      {has('input') ? <ColorPicker.Input data-testid="input" {...partProps.input} /> : null}
      {has('red') ? (
        <ColorPicker.ChannelInput channel="red" data-testid="red" {...partProps.red} />
      ) : null}
      {has('saturation-input') ? (
        <ColorPicker.ChannelInput channel="saturation" data-testid="saturation-input" />
      ) : null}
      {has('swatch') ? <ColorPicker.Swatch data-testid="swatch" {...partProps.swatch} /> : null}
      {has('value') ? (
        <ColorPicker.Value data-testid="value" {...partProps.value}>
          {valueChildren}
        </ColorPicker.Value>
      ) : null}
      {has('eye-dropper') ? (
        <ColorPicker.EyeDropper data-testid="eye-dropper" {...partProps.eyeDropper} />
      ) : null}
      {has('swatches') ? (
        <ColorSwatchPicker.Root aria-label="Presets" data-testid="swatches">
          {SWATCHES.map((color) => (
            <ColorSwatchPicker.Item key={color} value={color} data-testid={`item-${color}`} />
          ))}
        </ColorSwatchPicker.Root>
      ) : null}
    </>
  )
}

/** An inline picker (no Trigger) named "Background", with buttons around it when `around`. */
export function Inline(props: PartsProps & { rootProps?: Record<string, any>; around?: boolean }) {
  const { rootProps = {}, around = false, ...parts } = props
  return (
    <div>
      {around ? <button type="button">before</button> : null}
      <ColorPicker.Root aria-label="Background" locale="en-US" data-testid="root" {...rootProps}>
        <Parts {...parts} />
      </ColorPicker.Root>
      {around ? <button type="button">after</button> : null}
    </div>
  )
}

/** A picker whose parent stores every emitted value and passes it back as `value`. */
export function Controlled(
  props: PartsProps & {
    initial: string | null
    onValueChange?: (value: string | null, details: any) => void
    rootProps?: Record<string, any>
  },
) {
  const { initial, onValueChange, rootProps = {}, ...parts } = props
  const [value, setValue] = React.useState<string | null>(initial)
  return (
    <Inline
      {...parts}
      rootProps={{
        ...rootProps,
        value,
        onValueChange: (next: string | null, details: any) => {
          onValueChange?.(next, details)
          setValue(next)
        },
      }}
    />
  )
}

function rangeIn(testId: string, selector = 'input[type="range"]') {
  const found = screen.getByTestId(testId).querySelector<HTMLInputElement>(selector)
  if (!found) {
    throw new Error(`No range input in ${testId}`)
  }
  return found
}

export const root = () => screen.getByTestId('root')
export const areaThumb = () => screen.getByTestId('area-thumb')
export const areaX = () => rangeIn('area-thumb', 'input[aria-orientation="horizontal"]')
export const areaY = () => rangeIn('area-thumb', 'input[aria-orientation="vertical"]')
export const hueInput = () => rangeIn('hue-thumb')
export const alphaInput = () => rangeIn('alpha-thumb')
export const wheelInput = () => rangeIn('wheel-thumb')
export const textInput = () => screen.getByTestId('input') as HTMLInputElement
export const redInput = () => screen.getByTestId('red') as HTMLInputElement

export const submitted = () =>
  Array.from(new FormData(screen.getByTestId('form') as HTMLFormElement).entries())

export async function focus(element: HTMLElement) {
  await act(() => element.focus())
}

/** The value text after the last ", ": the color's description. */
export const colorNameIn = (text: string | null) => (text ?? '').split(', ').at(-1)

/** Emitted values, in order. */
export const values = (spy: { mock: { calls: any[][] } }) => spy.mock.calls.map((call) => call[0])
export const reasons = (spy: { mock: { calls: any[][] } }) =>
  spy.mock.calls.map((call) => call[1].reason)

const rect = (left: number, top: number, width: number, height: number) =>
  new DOMRect(left, top, width, height)

/** As upstream Slider's tests: the surface's box is replaced, 100 by 100 at the origin by default. */
export function stubRect(element: HTMLElement, box = rect(0, 0, 100, 100)) {
  vi.spyOn(element, 'getBoundingClientRect').mockImplementation(() => box)
}
export { rect }

const POINTER_CAPTURE = ['setPointerCapture', 'hasPointerCapture', 'releasePointerCapture'] as const

/**
 * Synthetic pointer events have no active pointer to capture, so the capture methods are replaced
 * for the pointer tests, as upstream Slider's tests do.
 */
export function stubPointerCapture() {
  const descriptors = POINTER_CAPTURE.map((method) =>
    Object.getOwnPropertyDescriptor(Element.prototype, method),
  )
  POINTER_CAPTURE.forEach((method) => {
    Object.defineProperty(Element.prototype, method, {
      configurable: true,
      value: vi.fn(() => false),
    })
  })
  return () => {
    POINTER_CAPTURE.forEach((method, index) => {
      const descriptor = descriptors[index]
      if (descriptor) {
        Object.defineProperty(Element.prototype, method, descriptor)
      } else {
        Reflect.deleteProperty(Element.prototype, method)
      }
    })
  }
}

export type PointerType = 'mouse' | 'touch' | 'pen'

function touches(target: Element, clientX: number, clientY: number) {
  return { changedTouches: [new Touch({ identifier: 1, target, clientX, clientY })] }
}

/**
 * A primary press, the moves and the release the way a browser sends them: pointer events, and
 * touch events too for a touch. Moves and the release go to the document, outside the surface.
 */
export const pointer = {
  async down(target: Element, x: number, y: number, pointerType: PointerType = 'mouse') {
    const init = { pointerType, pointerId: 1, isPrimary: true, button: 0, buttons: 1 }
    await fireEvent.pointerDown(target, { ...init, clientX: x, clientY: y })
    if (pointerType === 'touch') {
      await fireEvent.touchStart(target, touches(target, x, y))
    }
  },
  async move(x: number, y: number, pointerType: PointerType = 'mouse') {
    const init = { pointerType, pointerId: 1, isPrimary: true, buttons: 1 }
    await fireEvent.pointerMove(document.body, { ...init, clientX: x, clientY: y })
    if (pointerType === 'touch') {
      await fireEvent.touchMove(document.body, touches(document.body, x, y))
    }
  },
  async up(x: number, y: number, pointerType: PointerType = 'mouse') {
    const init = { pointerType, pointerId: 1, isPrimary: true, button: 0, buttons: 0 }
    await fireEvent.pointerUp(document.body, { ...init, clientX: x, clientY: y })
    if (pointerType === 'touch') {
      await fireEvent.touchEnd(document.body, touches(document.body, x, y))
    }
  },
  async cancel(target: Element, pointerType: PointerType = 'mouse') {
    await fireEvent.pointerCancel(target, { pointerType, pointerId: 1, isPrimary: true })
  },
  async press(target: Element, x: number, y: number, pointerType: PointerType = 'mouse') {
    await pointer.down(target, x, y, pointerType)
    await pointer.up(x, y, pointerType)
  },
}
