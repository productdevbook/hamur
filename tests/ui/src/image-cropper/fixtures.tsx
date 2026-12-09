import * as React from 'react'
import { afterEach, beforeEach, expect, onTestFinished, vi } from 'vitest'
import { ImageCropper } from '@base-ui/react/image-cropper'
import { firePointer, isJSDOM } from '#test-utils'
import { act, fireEvent, screen, waitFor } from '@mui/internal-test-utils'

/**
 * Shared by the Image Cropper suites. Upstream has no cropper: the decisions and the API sections
 * of `docs/design/log/image-cropper.md` are the spec, on top of section 5 of
 * `image-cropper-research.md`.
 *
 * The image is 1,200 by 800 and the Viewport 400 by 300 unless a test says otherwise, so at zoom 1
 * the image is fitted at a third of its size (400 by 266.67, centred) and the automatic crop is
 * 960 by 640 at 120, 80. `LARGE` is a 1,200 by 800 Viewport, where one CSS px is one image px at
 * zoom 1 and the steps are `step` and `largeStep` themselves (decision 16).
 *
 * jsdom has no layout, no image decoding and no `ResizeObserver`. `setupLayout()` (called in each
 * suite) installs, for the test:
 *
 * - in jsdom, a `ResizeObserver` stand-in that `resize()` drives, and `measure()`, which stubs the
 *   Viewport's `clientWidth` and `clientHeight` from its inline `width`, `height` and padding, and
 *   the Image's `naturalWidth`, `naturalHeight` and `complete` (1,200 by 800 or the size given),
 *   then fires `load`;
 * - in both environments, a gate on the Image part (`data-testid="image"`): until `measure()`,
 *   `loadImage()` or `failImage()` releases its current `src`, the Image reports `complete`
 *   false, `naturalWidth` 0, a pending `decode()`, and its `load` and `error` events are held. In a
 *   browser the real image then loads (a 1,200 by 800 PNG drawn on a canvas), so the state before
 *   the image is ready is the same in both environments.
 */
export interface Size {
  width: number
  height: number
}

export interface Crop {
  x: number
  y: number
  width: number
  height: number
}

export const IMAGE: Size = { width: 1200, height: 800 }
export const VIEWPORT: Size = { width: 400, height: 300 }
export const LARGE: Size = { width: 1200, height: 800 }
export const PORTRAIT: Size = { width: 800, height: 1200 }

/** The automatic crop of the 1,200 by 800 image: 0.8 of each side, centred (decision 36). */
export const INITIAL: Crop = { x: 120, y: 80, width: 960, height: 640 }

export const HANDLE_POSITIONS = [
  'top',
  'right',
  'bottom',
  'left',
  'top-left',
  'top-right',
  'bottom-left',
  'bottom-right',
] as const
export type HandlePosition = (typeof HANDLE_POSITIONS)[number]
export const EDGES = ['top', 'right', 'bottom', 'left'] as const
export const CORNERS = ['top-left', 'top-right', 'bottom-left', 'bottom-right'] as const

const TINY_PNG =
  'data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mNkYAAAAAYAAjCB0C8AAAAASUVORK5CYII='

/** An image the browser cannot decode. */
export const BROKEN_SRC = 'data:image/png;base64,AAAA'

/** A 60 by 40 PNG (red, green / blue, yellow quadrants) the test server serves. */
export const QUADRANTS_URL = new URL('./quadrants-60x40.png', import.meta.url).href

const QUADRANT_COLORS = [
  ['#ff0000', '#00ff00', '#0000ff', '#ffff00'],
  ['#ff00ff', '#00ffff', '#ffffff', '#000000'],
]

/** Paints four quadrants on a canvas of the given size (a browser only). */
export function quadrantCanvas(size: Size, variant = 0) {
  const canvas = document.createElement('canvas')
  canvas.width = size.width
  canvas.height = size.height
  const context = canvas.getContext('2d')!
  const colors = QUADRANT_COLORS[variant % QUADRANT_COLORS.length]
  const halfWidth = Math.floor(size.width / 2)
  const halfHeight = Math.floor(size.height / 2)
  const boxes = [
    [0, 0, halfWidth, halfHeight],
    [halfWidth, 0, size.width - halfWidth, halfHeight],
    [0, halfHeight, halfWidth, size.height - halfHeight],
    [halfWidth, halfHeight, size.width - halfWidth, size.height - halfHeight],
  ]
  boxes.forEach(([x, y, width, height], index) => {
    context.fillStyle = colors[index]
    context.fillRect(x, y, width, height)
  })
  return canvas
}

const jsdomSizes = new Map<string, Size>()
const sources = new Map<string, string>()

/**
 * A `src` for an image of the given size: a PNG data URL in a browser; in jsdom, which decodes
 * nothing, a distinct data URL whose size `measure()` stubs.
 */
export function imageSrc(size: Size = IMAGE, variant = 0) {
  const key = `${size.width}x${size.height}-${variant}`
  let src = sources.get(key)
  if (!src) {
    src = isJSDOM ? `${TINY_PNG}#${key}` : quadrantCanvas(size, variant).toDataURL('image/png')
    sources.set(key, src)
    jsdomSizes.set(src, size)
  }
  return src
}

const blobSizes = new WeakMap<Blob, Size>()

/** A PNG Blob of the given size (a real one in a browser). */
export async function imageBlob(size: Size = IMAGE, variant = 0): Promise<Blob> {
  const blob = isJSDOM
    ? new Blob([`png ${size.width}x${size.height}-${variant}`], { type: 'image/png' })
    : await new Promise<Blob>((resolve) => {
        quadrantCanvas(size, variant).toBlob((result) => resolve(result!), 'image/png')
      })
  blobSizes.set(blob, size)
  return blob
}

// ---------------------------------------------------------------------------------------------
// The layout stub and the image gate.

interface GateRecord {
  /** The `src` released for loading; the gate holds any other. */
  released: string | null
  failed: boolean
  size: Size
  held: string | null
  waiters: Array<() => void>
}

const gates = new WeakMap<HTMLImageElement, GateRecord>()

function isGated(element: unknown): element is HTMLImageElement {
  return element instanceof HTMLImageElement && element.getAttribute('data-testid') === 'image'
}

function gateOf(image: HTMLImageElement) {
  let record = gates.get(image)
  if (!record) {
    record = { released: null, failed: false, size: IMAGE, held: null, waiters: [] }
    gates.set(image, record)
  }
  return record
}

const isReleased = (image: HTMLImageElement) =>
  gateOf(image).released !== null && gateOf(image).released === image.getAttribute('src')

/**
 * Holds a gated Image's `load` and `error` in the capture phase of the document (a `load` event
 * never reaches the window), before any listener on the Image.
 */
function hold(event: Event) {
  const target = event.target
  if (isGated(target) && !isReleased(target)) {
    event.stopImmediatePropagation()
    gateOf(target).held = event.type
  }
}

let observers: Set<ResizeObserverStub> | null = null

class ResizeObserverStub {
  targets = new Set<Element>()

  constructor(private callback: ResizeObserverCallback) {
    observers!.add(this)
  }

  observe(target: Element) {
    this.targets.add(target)
  }

  unobserve(target: Element) {
    this.targets.delete(target)
  }

  disconnect() {
    this.targets.clear()
    observers?.delete(this)
  }

  notify() {
    if (this.targets.size === 0) {
      return
    }
    const entries = Array.from(this.targets, (target) => {
      const box = { inlineSize: target.clientWidth, blockSize: target.clientHeight }
      return {
        target,
        contentRect: { width: target.clientWidth, height: target.clientHeight },
        contentBoxSize: [box],
        borderBoxSize: [box],
        devicePixelContentBoxSize: [box],
      }
    })
    this.callback(entries as unknown as ResizeObserverEntry[], this as unknown as ResizeObserver)
  }
}

function patch(target: object, key: string, descriptor: PropertyDescriptor) {
  const previous = Object.getOwnPropertyDescriptor(target, key)
  Object.defineProperty(target, key, { configurable: true, ...descriptor })
  return () => {
    if (previous) {
      Object.defineProperty(target, key, previous)
    } else {
      Reflect.deleteProperty(target, key)
    }
  }
}

/** Installs the jsdom `ResizeObserver` stand-in and the image gate around every test. */
export function setupLayout() {
  let restore: Array<() => void> = []

  beforeEach(() => {
    const proto = HTMLImageElement.prototype
    const native = {
      complete: Object.getOwnPropertyDescriptor(proto, 'complete')!.get!,
      naturalWidth: Object.getOwnPropertyDescriptor(proto, 'naturalWidth')!.get!,
      naturalHeight: Object.getOwnPropertyDescriptor(proto, 'naturalHeight')!.get!,
      decode: proto.decode as undefined | (() => Promise<void>),
    }
    restore = [
      patch(proto, 'complete', {
        get(this: HTMLImageElement) {
          if (!isGated(this)) {
            return native.complete.call(this)
          }
          return isReleased(this) && (isJSDOM || native.complete.call(this))
        },
      }),
      patch(proto, 'naturalWidth', {
        get(this: HTMLImageElement) {
          if (!isGated(this)) {
            return native.naturalWidth.call(this)
          }
          if (!isReleased(this)) {
            return 0
          }
          if (isJSDOM) {
            return gateOf(this).failed ? 0 : gateOf(this).size.width
          }
          return native.naturalWidth.call(this)
        },
      }),
      patch(proto, 'naturalHeight', {
        get(this: HTMLImageElement) {
          if (!isGated(this)) {
            return native.naturalHeight.call(this)
          }
          if (!isReleased(this)) {
            return 0
          }
          if (isJSDOM) {
            return gateOf(this).failed ? 0 : gateOf(this).size.height
          }
          return native.naturalHeight.call(this)
        },
      }),
      patch(proto, 'decode', {
        writable: true,
        value(this: HTMLImageElement) {
          const settle = () => {
            if (!isJSDOM && native.decode) {
              return native.decode.call(this)
            }
            return gateOf(this).failed
              ? Promise.reject(new DOMException('The image could not be decoded.', 'EncodingError'))
              : Promise.resolve()
          }
          if (!isGated(this) || isReleased(this)) {
            return settle()
          }
          return new Promise<void>((resolve, reject) => {
            gateOf(this).waiters.push(() => {
              settle().then(resolve, reject)
            })
          })
        },
      }),
    ]

    document.addEventListener('load', hold, true)
    document.addEventListener('error', hold, true)
    restore.push(() => {
      document.removeEventListener('load', hold, true)
      document.removeEventListener('error', hold, true)
    })

    if (isJSDOM) {
      observers = new Set()
      restore.push(patch(window, 'ResizeObserver', { writable: true, value: ResizeObserverStub }))
      restore.push(() => {
        observers = null
      })
    }
  })

  afterEach(() => {
    restore.toReversed().forEach((undo) => undo())
    restore = []
  })
}

const px = (value: string) => Number.parseFloat(value) || 0

const stubbedBoxes = new WeakSet<HTMLElement>()

/** Gives a jsdom Viewport the box its inline style describes, read on every access. */
function stubViewportBox(element: HTMLElement) {
  if (!isJSDOM || stubbedBoxes.has(element)) {
    return
  }
  stubbedBoxes.add(element)
  const box = (axis: 'width' | 'height') => {
    const style = element.style
    if (axis === 'width') {
      return px(style.width) + px(style.paddingLeft) + px(style.paddingRight)
    }
    return px(style.height) + px(style.paddingTop) + px(style.paddingBottom)
  }
  Object.defineProperty(element, 'clientWidth', { configurable: true, get: () => box('width') })
  Object.defineProperty(element, 'clientHeight', { configurable: true, get: () => box('height') })
  Object.defineProperty(element, 'offsetWidth', { configurable: true, get: () => box('width') })
  Object.defineProperty(element, 'offsetHeight', { configurable: true, get: () => box('height') })
}

/** Runs the jsdom `ResizeObserver` callbacks; in a browser waits for two frames. */
export async function resize() {
  if (isJSDOM) {
    document.querySelectorAll<HTMLElement>('[data-testid="viewport"]').forEach(stubViewportBox)
    await act(() => {
      observers?.forEach((observer) => observer.notify())
    })
    return
  }
  await act(
    () =>
      new Promise<void>((resolve) => {
        requestAnimationFrame(() => requestAnimationFrame(() => resolve()))
      }),
  )
}

function release(imageElement: HTMLImageElement, failed: boolean, size?: Size) {
  const record = gateOf(imageElement)
  const src = imageElement.getAttribute('src')
  record.released = src
  record.failed = failed
  record.size = size ?? (src ? jsdomSizes.get(src) : undefined) ?? IMAGE
  const waiters = record.waiters
  record.waiters = []
  waiters.forEach((wake) => wake())
  const held = record.held
  record.held = null
  if (held) {
    imageElement.dispatchEvent(new Event(held))
  } else if (isJSDOM) {
    imageElement.dispatchEvent(new Event(failed ? 'error' : 'load'))
  }
}

/**
 * Lets the Image load its current `src` without waiting for the cropper to be ready: in jsdom the
 * stubbed size (`image`, or the size `imageSrc` registered, or 1,200 by 800) and `load`; in a
 * browser the held or the coming real `load`.
 */
export async function loadImage(options: { image?: Size } = {}) {
  document.querySelectorAll<HTMLElement>('[data-testid="viewport"]').forEach(stubViewportBox)
  if (isJSDOM) {
    await act(() => {
      observers?.forEach((observer) => observer.notify())
    })
  }
  const element = image()
  // A Blob `src` gets its object URL after mount.
  await waitFor(() => {
    expect(element.getAttribute('src')).not.toBe(null)
  })
  await act(() => release(element, false, options.image))
}

/** `loadImage()`, then waits until the Root is ready (the Area is mounted). */
export async function measure(options: { image?: Size } = {}) {
  await loadImage(options)
  await waitFor(() => {
    expect(root()).toHaveAttribute('data-ready')
  })
  await waitFor(() => {
    expect(queryArea()).not.toBe(null)
  })
}

/** Lets the Image fail: an `error` event in jsdom, the browser's own for `BROKEN_SRC`. */
export async function failImage() {
  const element = image()
  await act(() => release(element, true))
  await waitFor(() => {
    expect(root()).toHaveAttribute('data-error')
  })
}

// ---------------------------------------------------------------------------------------------
// The cropper.

export interface CropperProps {
  rootProps?: Record<string, any>
  viewportProps?: Record<string, any>
  imageProps?: Record<string, any>
  areaProps?: Record<string, any>
  gridProps?: Record<string, any>
  handleProps?: Partial<Record<HandlePosition, Record<string, any>>>
  statusProps?: Record<string, any>
  /** The Viewport's content box; 400 by 300 by default. */
  size?: Size
  /** The Handles rendered, in order; all eight by default. */
  handles?: readonly HandlePosition[]
  grid?: boolean
  status?: boolean
  /** Buttons "before" and "after" outside the Root. */
  around?: boolean
  /** Rendered inside the Root after the Viewport. */
  children?: React.ReactNode
}

/**
 * A Root (name `crop`) with a Viewport, an Image (alt "A photo"), an Area holding a Grid and the
 * eight Handles, and a Status. Test ids: `root`, `viewport`, `image`, `area`, `grid`,
 * `handle-<position>`, `status`.
 */
export function Cropper(props: CropperProps) {
  const {
    rootProps = {},
    viewportProps = {},
    imageProps = {},
    areaProps = {},
    gridProps = {},
    handleProps = {},
    statusProps = {},
    size = VIEWPORT,
    handles = HANDLE_POSITIONS,
    grid = true,
    status = true,
    around = false,
    children,
  } = props
  const { style: viewportStyle, ...viewportRest } = viewportProps
  return (
    <div>
      {around ? (
        <button type="button" data-testid="before">
          before
        </button>
      ) : null}
      <ImageCropper.Root data-testid="root" name="crop" {...rootProps}>
        <ImageCropper.Viewport
          data-testid="viewport"
          style={{ width: `${size.width}px`, height: `${size.height}px`, ...viewportStyle }}
          {...viewportRest}
        >
          <ImageCropper.Image data-testid="image" alt="A photo" src={imageSrc()} {...imageProps} />
          <ImageCropper.Area data-testid="area" {...areaProps}>
            {grid ? <ImageCropper.Grid data-testid="grid" {...gridProps} /> : null}
            {handles.map((position, index) => (
              <ImageCropper.Handle
                key={`${position}-${index}`}
                position={position}
                data-testid={`handle-${position}`}
                style={{ width: '10px', height: '10px' }}
                {...handleProps[position]}
              />
            ))}
          </ImageCropper.Area>
        </ImageCropper.Viewport>
        {status ? <ImageCropper.Status data-testid="status" {...statusProps} /> : null}
        {children}
      </ImageCropper.Root>
      {around ? (
        <button type="button" data-testid="after">
          after
        </button>
      ) : null}
    </div>
  )
}

export interface ControlledProps extends CropperProps {
  initial: Crop | null
  onValueChange?: (value: Crop | null, details: any) => void
}

/** A Cropper whose parent stores every change it is offered (unless cancelled) as `value`. */
export function Controlled(props: ControlledProps) {
  const { initial, onValueChange, rootProps = {}, ...rest } = props
  const [value, setValue] = React.useState<Crop | null>(initial)
  return (
    <Cropper
      {...rest}
      rootProps={{
        ...rootProps,
        value,
        onValueChange: (next: Crop | null, details: any) => {
          onValueChange?.(next, details)
          if (!details.isCanceled) {
            setValue(next)
          }
        },
      }}
    />
  )
}

export const root = () => screen.getByTestId('root')
export const viewport = () => screen.getByTestId('viewport')
export const image = () => screen.getByTestId<HTMLImageElement>('image')
export const area = () => screen.getByTestId('area')
export const queryArea = () => screen.queryByTestId('area')
export const grid = () => screen.getByTestId('grid')
export const handle = (position: HandlePosition) => screen.getByTestId(`handle-${position}`)
export const status = () => screen.getByTestId('status')
export const hiddenInput = (name = 'crop') =>
  document.querySelector<HTMLInputElement>(`input[name="${name}"]`)

/** The hidden input's JSON (decision 51), or `null` while it is `''`. */
export function formValue(name = 'crop') {
  const text = hiddenInput(name)!.value
  return text === '' ? null : JSON.parse(text)
}

/** The current crop from the hidden input. */
export function current(name = 'crop'): Crop {
  const { x, y, width, height } = formValue(name)
  return { x, y, width, height }
}

/** The JSON of decision 51, in its key order. */
export const json = (crop: Crop, rotation = 0, flip = 'none', zoom = 1) =>
  JSON.stringify({ ...crop, rotation, flip, zoom })

export const values = (spy: { mock: { calls: any[][] } }) => spy.mock.calls.map((call) => call[0])
export const reasons = (spy: { mock: { calls: any[][] } }) =>
  spy.mock.calls.map((call) => call[1].reason)

const number = (value: number, locale?: string) => new Intl.NumberFormat(locale).format(value)

/** The default `aria-valuetext` of the Area. */
export function valueText(crop: Crop, extra: string[] = [], locale?: string) {
  return [
    `${number(crop.width, locale)} by ${number(crop.height, locale)} pixels, ${number(crop.x, locale)} pixels from the left, ${number(crop.y, locale)} from the top`,
    ...extra,
  ].join(', ')
}

export async function focus(element: HTMLElement) {
  await act(() => element.focus())
}

/** A `keydown` on the active element; `true` when nothing called `preventDefault()`. */
export async function keyDown(target: HTMLElement, key: string, init: Record<string, any> = {}) {
  return fireEvent.keyDown(target, { key, ...init })
}

export async function keyUp(target: HTMLElement, key: string, init: Record<string, any> = {}) {
  return fireEvent.keyUp(target, { key, ...init })
}

/** `keydown` then `keyup` of one key; returns the `keydown`'s `dispatchEvent` result. */
export async function press(target: HTMLElement, key: string, init: Record<string, any> = {}) {
  const notPrevented = await keyDown(target, key, init)
  await keyUp(target, key, init)
  return notPrevented
}

/**
 * A `keydown` dispatched as a plain DOM event, for an element that is not or cannot be the active
 * element (a disabled Area); `true` when nothing called `preventDefault()`.
 */
export async function dispatchKeyDown(target: HTMLElement, key: string) {
  let notPrevented = true
  await act(() => {
    notPrevented = target.dispatchEvent(
      new KeyboardEvent('keydown', { key, bubbles: true, cancelable: true }),
    )
  })
  return notPrevented
}

export async function wait(milliseconds: number) {
  await new Promise<void>((resolve) => {
    setTimeout(resolve, milliseconds)
  })
}

/** Gives jsdom (which has none) object URL functions, and spies on them. */
export function spyObjectUrls() {
  const native = typeof URL.createObjectURL === 'function'
  if (!native) {
    let count = 0
    ;(URL as any).createObjectURL = () => {
      count += 1
      return `blob:image-cropper-${count}`
    }
    ;(URL as any).revokeObjectURL = () => {}
    onTestFinished(() => {
      delete (URL as any).createObjectURL
      delete (URL as any).revokeObjectURL
    })
  }
  return {
    create: vi.spyOn(URL, 'createObjectURL'),
    revoke: vi.spyOn(URL, 'revokeObjectURL'),
  }
}

/** The size registered for a Blob made by `imageBlob`. */
export const blobSize = (blob: Blob) => blobSizes.get(blob) ?? IMAGE

// ---------------------------------------------------------------------------------------------
// Pointer gestures (a browser): synthetic pointer events with stubbed capture, as Splitter's.

const POINTER_CAPTURE = ['setPointerCapture', 'hasPointerCapture', 'releasePointerCapture'] as const

/**
 * Synthetic pointer events have no active pointer to capture, so the capture methods are replaced
 * by spies; the moves and the release are fired on the pressed element, where capture sends them.
 */
export function stubPointerCapture() {
  const restore = POINTER_CAPTURE.map((method) =>
    patch(Element.prototype, method, { writable: true, value: vi.fn(() => false) }),
  )
  return () => restore.forEach((undo) => undo())
}

export const MOUSE = { pointerType: 'mouse', pointerId: 1, isPrimary: true, button: 0 }
export const TOUCH = { pointerType: 'touch', pointerId: 11, isPrimary: true, button: 0 }

let clock = 100

/** A point in the Viewport's padding box, in client coordinates. */
export function inViewport(x: number, y: number) {
  const box = viewport().getBoundingClientRect()
  return {
    clientX: box.left + viewport().clientLeft + x,
    clientY: box.top + viewport().clientTop + y,
  }
}

/** The centre of an element, in client coordinates. */
export function centreOf(element: Element) {
  const box = element.getBoundingClientRect()
  return { clientX: box.left + box.width / 2, clientY: box.top + box.height / 2 }
}

/**
 * Presses `target` at `at` (client coordinates) and returns `move(dx, dy, init)`, `release()` and
 * `cancel()`, each fired on `target` with the pointer `init` (mouse by default).
 */
export async function drag(
  target: Element,
  at: { clientX: number; clientY: number },
  pointer: Record<string, any> = MOUSE,
  init: Record<string, any> = {},
) {
  const start = { ...at }
  const last = { ...at }
  clock += 1000
  await act(() => {
    firePointer.down(target, { ...pointer, ...init, buttons: 1, ...start, timeStamp: clock })
  })
  return {
    async move(dx: number, dy: number, moveInit: Record<string, any> = {}) {
      clock += 16
      last.clientX = start.clientX + dx
      last.clientY = start.clientY + dy
      await act(() => {
        firePointer.move(target, {
          ...pointer,
          ...init,
          ...moveInit,
          buttons: 1,
          ...last,
          timeStamp: clock,
        })
      })
    },
    async release() {
      clock += 16
      await act(() => {
        firePointer.up(target, { ...pointer, ...init, buttons: 0, ...last, timeStamp: clock })
      })
    },
    async cancel() {
      await act(() => {
        fireEvent.pointerCancel(target, { ...pointer, ...last })
      })
    },
  }
}

/** A CSS variable of the Viewport in px. */
export const cssVar = (name: string) => px(viewport().style.getPropertyValue(name))
