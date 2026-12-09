import * as React from 'react'
import { vi } from 'vitest'
import { SignaturePad } from '@base-ui/react/signature-pad'
import { Dialog } from '@base-ui/react/dialog'
import { Field } from '@base-ui/react/field'
import { Form } from '@base-ui/react/form'
import { firePointer, isJSDOM } from '#test-utils'
import { act, fireEvent, screen } from '@mui/internal-test-utils'

/**
 * Shared by the Signature Pad suite. Upstream has no signature pad: decision 53
 * (`docs/design/log/signature-pad.md`) is the spec.
 *
 * Parts are found by `data-testid`: `root`, `control`, `strokes`, `guide`, `clear`, `undo`,
 * `redo`, `field`, `label`, `description`, `error`, `form`. The Control is 300 by 150 CSS pixels
 * with no border; in jsdom `layout()` gives it that box at the origin, a browser lays it out.
 */

export interface SignaturePoint {
  x: number
  y: number
  pressure: number
}

export interface SignatureStroke {
  points: readonly SignaturePoint[]
  pointerType: 'mouse' | 'pen' | 'touch'
}

export type PointerType = SignatureStroke['pointerType']

export const LABEL = 'Signature'
export const DESCRIPTION = 'Sign with your mouse, finger or a pen.'
export const ERROR = 'Sign a little larger.'
export const WIDTH = 300
export const HEIGHT = 150
export const DEFAULT_WIDTHS = { minStrokeWidth: 1, maxStrokeWidth: 3 }

const point = (x: number, y: number, pressure = 0.5): SignaturePoint => ({ x, y, pressure })

export const LINE: SignatureStroke = {
  pointerType: 'mouse',
  points: [point(20, 30), point(60, 40), point(100, 60)],
}
export const CURVE: SignatureStroke = {
  pointerType: 'touch',
  points: [point(120, 100), point(150, 80), point(180, 100), point(210, 80)],
}
export const DOT: SignatureStroke = { pointerType: 'pen', points: [point(150, 75, 1)] }
/** From the top left to the bottom right: the bounds' top-right and bottom-left corners hold no ink. */
export const DIAGONAL: SignatureStroke = {
  pointerType: 'mouse',
  points: [point(10, 10), point(60, 60), point(110, 110)],
}

export interface PadOptions {
  /** A Field.Root around the Root with the Field.Label "Signature"; on by default, its props when an object. Without it the Control is named by `controlProps`. */
  field?: boolean | Record<string, any>
  /** A Field.Description "Sign with your mouse, finger or a pen." after the Root. */
  description?: boolean
  /** A Field.Error "Sign a little larger." after the description. */
  error?: boolean | Record<string, any>
  /** Clear, Undo and Redo after the Control; on by default. */
  buttons?: boolean
  /** A Guide inside the Control; on by default. */
  guide?: boolean
  /** The Strokes part inside the Control; on by default. */
  strokes?: boolean
  controlProps?: Record<string, any>
  strokesProps?: Record<string, any>
  buttonProps?: Partial<Record<'clear' | 'undo' | 'redo', Record<string, any>>>
}

/**
 * A Signature Pad with every part, in a Field labelled "Signature" unless `field` is `false`.
 * `rootProps` are passed to the Root as given, so the pad is uncontrolled unless they hold `value`.
 */
export function Pad(props: { rootProps?: Record<string, any>; options?: PadOptions }) {
  const { rootProps = {}, options = {} } = props
  const field = options.field ?? true
  const fieldProps = typeof field === 'object' ? field : {}
  const errorProps = typeof options.error === 'object' ? options.error : {}
  const pad = (
    <SignaturePad.Root data-testid="root" {...rootProps}>
      <SignaturePad.Control
        data-testid="control"
        {...options.controlProps}
        style={{ width: WIDTH, height: HEIGHT, ...options.controlProps?.style }}
      >
        {(options.guide ?? true) ? (
          <SignaturePad.Guide data-testid="guide">×</SignaturePad.Guide>
        ) : null}
        {(options.strokes ?? true) ? (
          <SignaturePad.Strokes data-testid="strokes" {...options.strokesProps} />
        ) : null}
      </SignaturePad.Control>
      {(options.buttons ?? true) ? (
        <div>
          <SignaturePad.Clear data-testid="clear" {...options.buttonProps?.clear}>
            ⌫
          </SignaturePad.Clear>
          <SignaturePad.Undo data-testid="undo" {...options.buttonProps?.undo}>
            ↶
          </SignaturePad.Undo>
          <SignaturePad.Redo data-testid="redo" {...options.buttonProps?.redo}>
            ↷
          </SignaturePad.Redo>
        </div>
      ) : null}
    </SignaturePad.Root>
  )
  if (!field) {
    return pad
  }
  return (
    <Field.Root data-testid="field" {...fieldProps}>
      <Field.Label data-testid="label">{LABEL}</Field.Label>
      {pad}
      {options.description ? (
        <Field.Description data-testid="description">{DESCRIPTION}</Field.Description>
      ) : null}
      {options.error ? (
        <Field.Error data-testid="error" {...errorProps}>
          {ERROR}
        </Field.Error>
      ) : null}
    </Field.Root>
  )
}

/** The Pad between a Before and an After button. */
export function Page(props: { rootProps?: Record<string, any>; options?: PadOptions }) {
  return (
    <div>
      <button type="button">Before</button>
      <Pad {...props} />
      <button type="button">After</button>
    </div>
  )
}

/**
 * The app holds the strokes, starting from `initial`, and keeps every change it is not asked to
 * refuse. Replace sets `[DOT]` from outside the pad.
 */
export function Controlled(props: {
  initial?: readonly SignatureStroke[]
  rootProps?: Record<string, any>
  options?: PadOptions
}) {
  const { initial = [], rootProps = {}, options } = props
  const { onValueChange, ...other } = rootProps
  const [value, setValue] = React.useState<readonly SignatureStroke[]>(initial)
  return (
    <div>
      <Pad
        options={options}
        rootProps={{
          value,
          onValueChange: (next: readonly SignatureStroke[], details: any) => {
            onValueChange?.(next, details)
            if (!details.isCanceled) {
              setValue(next)
            }
          },
          ...other,
        }}
      />
      <button type="button" onClick={() => setValue([DOT])}>
        Replace
      </button>
    </div>
  )
}

/** The Pad in a Base UI Form with a Submit button; `onSubmit` prevents the navigation. */
export function InForm(props: {
  rootProps?: Record<string, any>
  options?: PadOptions
  onSubmit?: (event: { preventDefault(): void }) => void
}) {
  return (
    <Form
      data-testid="form"
      onSubmit={(event: { preventDefault(): void }) => {
        event.preventDefault()
        props.onSubmit?.(event)
      }}
    >
      <Pad rootProps={props.rootProps} options={props.options} />
      <button type="submit">Submit</button>
    </Form>
  )
}

/** The Pad in an open modal Dialog. */
export function InDialog(props: {
  rootProps?: Record<string, any>
  onOpenChange?: (...args: any[]) => void
}) {
  return (
    <Dialog.Root defaultOpen onOpenChange={props.onOpenChange}>
      <Dialog.Portal>
        <Dialog.Popup data-testid="dialog">
          <Dialog.Title>Sign the lease</Dialog.Title>
          <Pad rootProps={props.rootProps} />
        </Dialog.Popup>
      </Dialog.Portal>
    </Dialog.Root>
  )
}

/** The Pad inside a container scaled by 0.5 from its top-left corner. */
export function Scaled(props: { rootProps?: Record<string, any> }) {
  return (
    <div style={{ transform: 'scale(0.5)', transformOrigin: '0 0' }}>
      <Pad rootProps={props.rootProps} />
    </div>
  )
}

/**
 * Decision 5's "Draw or type": a Field with a typed name before the pad, which is required only
 * while the typed name is empty.
 */
export function DrawOrType(props: { onSubmit?: (event: { preventDefault(): void }) => void }) {
  const [typed, setTyped] = React.useState('')
  return (
    <Form
      data-testid="form"
      onSubmit={(event: { preventDefault(): void }) => {
        event.preventDefault()
        props.onSubmit?.(event)
      }}
    >
      <Field.Root name="typedName">
        <Field.Label>Type your name</Field.Label>
        <Field.Control
          data-testid="typed"
          autoComplete="name"
          onValueChange={(next: string) => setTyped(next)}
        />
      </Field.Root>
      <Pad
        rootProps={{ name: 'signature', format: 'json', required: typed === '' }}
        options={{ field: { name: 'signature' } }}
      />
      <button type="submit">Submit</button>
    </Form>
  )
}

export const root = () => screen.getByTestId('root')
export const control = () => screen.getByTestId('control')
export const strokes = () => screen.getByTestId('strokes')
export const guide = () => screen.getByTestId('guide')
export const clearButton = () => screen.getByTestId('clear')
export const undoButton = () => screen.getByTestId('undo')
export const redoButton = () => screen.getByTestId('redo')
export const field = () => screen.getByTestId('field')
export const label = () => screen.getByTestId('label')
export const button = (name: string) => screen.getByRole('button', { name })
export const paths = () => Array.from(strokes().querySelectorAll('path'))
export const hiddenInput = () => root().querySelector('input') as HTMLInputElement
export const status = () => root().nextElementSibling as HTMLElement
export const announced = () => (status().textContent ?? '').replace(/⁠/g, '')
export const describedBy = () => (control().getAttribute('aria-describedby') ?? '').split(' ')
/** The visually hidden state text the Control's `aria-describedby` names first. */
export const stateText = () => document.getElementById(describedBy()[0]) as HTMLElement
export const entries = () =>
  Array.from(new FormData(screen.getByTestId('form') as HTMLFormElement).entries())

/** Emitted values, in order. */
export const values = (spy: { mock: { calls: any[][] } }) => spy.mock.calls.map((call) => call[0])
export const details = (spy: { mock: { calls: any[][] } }, index = -1) =>
  spy.mock.calls.at(index)![1]
export const reasons = (spy: { mock: { calls: any[][] } }) =>
  spy.mock.calls.map((call) => call[1].reason)
/** The `[x, y]` of each point of a stroke. */
export const coordinates = (stroke: SignatureStroke) =>
  stroke.points.map((entry) => [entry.x, entry.y])

export async function focus(element: HTMLElement) {
  await act(async () => {
    element.focus()
  })
}

export async function settle() {
  await act(async () => {
    for (let index = 0; index < 5; index += 1) {
      await new Promise((resolve) => {
        setTimeout(resolve, 0)
      })
    }
  })
}

export async function wait(milliseconds: number) {
  await act(async () => {
    await new Promise((resolve) => {
      setTimeout(resolve, milliseconds)
    })
  })
}

export interface Box {
  left: number
  top: number
  width: number
  height: number
  /** The layout size, `width` and `height` when not given (no transform). */
  offsetWidth?: number
  offsetHeight?: number
}

/**
 * Gives an element a box in jsdom, which has no layout: `getBoundingClientRect` returns the
 * visual box, `offsetWidth` and `offsetHeight` the layout size.
 */
export function stubBox(element: HTMLElement, box: Box) {
  vi.spyOn(element, 'getBoundingClientRect').mockImplementation(
    () => new DOMRect(box.left, box.top, box.width, box.height),
  )
  Object.defineProperty(element, 'offsetWidth', {
    configurable: true,
    value: box.offsetWidth ?? box.width,
  })
  Object.defineProperty(element, 'offsetHeight', {
    configurable: true,
    value: box.offsetHeight ?? box.height,
  })
}

/** In jsdom, the Control's 300 by 150 box at the origin; a browser has laid it out already. */
export function layout() {
  if (isJSDOM) {
    stubBox(control(), { left: 0, top: 0, width: WIDTH, height: HEIGHT })
  }
}

const POINTER_CAPTURE = ['setPointerCapture', 'hasPointerCapture', 'releasePointerCapture'] as const

/**
 * Synthetic pointer events have no active pointer to capture (jsdom has no capture methods, and a
 * browser throws for an inactive pointer), so the capture methods are replaced by a record of the
 * captured ids per element. Returns the spies and a restore function.
 */
export function stubPointerCapture() {
  const descriptors = POINTER_CAPTURE.map((method) =>
    Object.getOwnPropertyDescriptor(Element.prototype, method),
  )
  const captured = new WeakMap<Element, Set<number>>()
  const idsOf = (element: Element) => {
    let ids = captured.get(element)
    if (!ids) {
      ids = new Set()
      captured.set(element, ids)
    }
    return ids
  }
  const spies = {
    setPointerCapture: vi.fn(function setPointerCapture(this: Element, id: number) {
      idsOf(this).add(id)
    }),
    hasPointerCapture: vi.fn(function hasPointerCapture(this: Element, id: number) {
      return idsOf(this).has(id)
    }),
    releasePointerCapture: vi.fn(function releasePointerCapture(this: Element, id: number) {
      idsOf(this).delete(id)
    }),
  }
  POINTER_CAPTURE.forEach((method) => {
    Object.defineProperty(Element.prototype, method, { configurable: true, value: spies[method] })
  })
  const restore = () => {
    POINTER_CAPTURE.forEach((method, index) => {
      const descriptor = descriptors[index]
      if (descriptor) {
        Object.defineProperty(Element.prototype, method, descriptor)
      } else {
        Reflect.deleteProperty(Element.prototype, method)
      }
    })
  }
  return { spies, restore }
}

const POINTER_IDS: Record<PointerType, number> = { mouse: 1, pen: 2, touch: 3 }

let clock = 1000

/** A time stamp later than every one given before, `step` milliseconds after the last. */
export function tick(step = 16) {
  clock += step
  return clock
}

export interface PointerInit {
  pointerType?: PointerType
  pointerId?: number
  pressure?: number
  button?: number
  buttons?: number
  /** Milliseconds since the previous pointer event of the suite. */
  step?: number
  coalescedEvents?: PointerEvent[]
  /** The element the event is sent to; the Control by default. */
  target?: Element
}

/** The client position of a point given in CSS pixels from the Control's top-left corner. */
export function at(x: number, y: number) {
  const box = control().getBoundingClientRect()
  return { clientX: box.left + x, clientY: box.top + y }
}

function pointerInit(x: number, y: number, init: PointerInit, defaults: Record<string, number>) {
  const pointerType = init.pointerType ?? 'mouse'
  return {
    ...at(x, y),
    pointerType,
    pointerId: init.pointerId ?? POINTER_IDS[pointerType],
    isPrimary: true,
    pressure: init.pressure ?? (defaults.buttons ? 0.5 : 0),
    button: init.button ?? defaults.button,
    buttons: init.buttons ?? defaults.buttons,
    ...(init.coalescedEvents ? { coalescedEvents: init.coalescedEvents } : {}),
    timeStamp: tick(init.step),
  }
}

/** A `pointermove` built for `coalescedEvents`, at a point relative to the Control. */
export function sample(x: number, y: number, init: PointerInit = {}) {
  const pointerType = init.pointerType ?? 'mouse'
  return new PointerEvent('pointermove', {
    ...at(x, y),
    pointerType,
    pointerId: init.pointerId ?? POINTER_IDS[pointerType],
    isPrimary: true,
    pressure: init.pressure ?? 0.5,
    button: -1,
    buttons: 1,
  })
}

/**
 * Timed pointer events at points relative to the Control, sent to the Control (the element that
 * captures the pointer). Each returns whether the event was left unprevented.
 */
export const pointer = {
  down: (x: number, y: number, init: PointerInit = {}) =>
    fired(firePointer.down(init.target ?? control(), pointerInit(x, y, init, PRESS))),
  move: (x: number, y: number, init: PointerInit = {}) =>
    fired(firePointer.move(init.target ?? control(), pointerInit(x, y, init, MOVE))),
  up: (x: number, y: number, init: PointerInit = {}) =>
    fired(firePointer.up(init.target ?? control(), pointerInit(x, y, init, RELEASE))),
  cancel: (init: PointerInit = {}) => {
    const pointerType = init.pointerType ?? 'mouse'
    return fired(
      fireEvent.pointerCancel(init.target ?? control(), {
        pointerType,
        pointerId: init.pointerId ?? POINTER_IDS[pointerType],
        isPrimary: true,
      }),
    )
  },
}

const PRESS = { button: 0, buttons: 1 }
const MOVE = { button: -1, buttons: 1 }
const RELEASE = { button: 0, buttons: 0 }

/** `fireEvent` returns a promise of the dispatch result in the adapters, a boolean in React. */
async function fired(result: unknown) {
  return (await result) as boolean
}

/**
 * A stroke through `points` (relative to the Control): a press at the first, a move to each of the
 * others, `step` milliseconds apart, and a release at the last unless `release` is `false`.
 * `pressure` is one value or one per point.
 */
export async function draw(
  points: ReadonlyArray<readonly [number, number]>,
  init: Omit<PointerInit, 'pressure'> & {
    pressure?: number | readonly number[]
    release?: boolean
  } = {},
) {
  const { pressure, release = true, ...other } = init
  const pressureAt = (index: number) =>
    typeof pressure === 'number' ? pressure : pressure?.[index]
  const [first, ...rest] = points
  await pointer.down(first[0], first[1], { ...other, pressure: pressureAt(0) })
  for (const [index, [x, y]] of rest.entries()) {
    await pointer.move(x, y, { ...other, pressure: pressureAt(index + 1) })
  }
  if (release) {
    const last = points.at(-1)!
    await pointer.up(last[0], last[1], { ...other, pressure: 0 })
  }
}

/** A stroke away from the others: a press, two moves and a release. */
export const SCRIBBLE = [
  [30, 40],
  [80, 60],
  [140, 50],
] as const

/** The text of a `data:` URL: base64 decoded, or percent decoded. */
export function decodeDataURL(url: string) {
  const comma = url.indexOf(',')
  const header = url.slice(0, comma)
  const body = url.slice(comma + 1)
  return header.endsWith(';base64') ? atob(body) : decodeURIComponent(body)
}

export function parseSVG(text: string) {
  return new DOMParser().parseFromString(text, 'image/svg+xml').documentElement
}

/** The `viewBox` of an `svg` element as four numbers. */
export const viewBox = (svg: Element) =>
  (svg.getAttribute('viewBox') ?? '')
    .trim()
    .split(/[\s,]+/)
    .map(Number)

/** Decodes a raster data URL in the browser and reads its size and one pixel. */
export async function readImage(url: string, x: number, y: number) {
  const image = new Image()
  await new Promise((resolve, reject) => {
    image.addEventListener('load', resolve)
    image.addEventListener('error', reject)
    image.src = url
  })
  const canvas = document.createElement('canvas')
  canvas.width = image.naturalWidth
  canvas.height = image.naturalHeight
  const context = canvas.getContext('2d')!
  context.drawImage(image, 0, 0)
  const pixel = Array.from(context.getImageData(x < 0 ? image.naturalWidth + x : x, y, 1, 1).data)
  return { width: image.naturalWidth, height: image.naturalHeight, pixel }
}
