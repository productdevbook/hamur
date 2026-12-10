import * as React from 'react'
import { expect, vi } from 'vitest'
import { FloatingPanel } from '@base-ui/react/floating-panel'
import { Dialog } from '@base-ui/react/dialog'
import { Select } from '@base-ui/react/select'
import { act, fireEvent, screen, waitFor } from '@mui/internal-test-utils'
import { firePointer } from '#test-utils'

/**
 * Shared by the Floating Panel suite. Upstream has no floating panel: decision 60
 * (`docs/design/log/floating-panel.md`) is the spec.
 *
 * `Panel` renders a button "Before", the Root (a Trigger "Open inspector", a Portal and a Popup
 * holding a DragHandle with the Title, Minimize, Maximize and Close, a Body with the Description and
 * a text field, and the eight ResizeHandles), then a button "After". Test ids: `before`, `trigger`,
 * `popup`, `drag-handle`, `title`, `minimize`, `maximize`, `close`, `body`, `description`, `field`,
 * `resize-<position>`, `after`, each with an optional suffix (`Two`).
 */

export type Stage = 'normal' | 'maximized' | 'minimized'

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

export const TITLE = 'Inspector'
export const DESCRIPTION = 'Arrow keys move the panel, Alt and arrow keys resize it.'
export const POSITION = { x: 40, y: 80 }
export const SIZE = { width: 240, height: 180 }
export const MIN_SIZE = { width: 120, height: 100 }
/** The element boundary of `Boundary`, in CSS px. */
export const BOUNDARY = { width: 600, height: 400 }

export interface PanelProps {
  rootProps?: Record<string, any>
  triggerProps?: Record<string, any>
  portalProps?: Record<string, any>
  popupProps?: Record<string, any>
  dragHandleProps?: Record<string, any>
  titleProps?: Record<string, any>
  minimizeProps?: Record<string, any>
  maximizeProps?: Record<string, any>
  closeProps?: Record<string, any>
  bodyProps?: Record<string, any>
  handleProps?: Record<string, any>
  /** Replaces the Body's content after the Description. */
  content?: React.ReactNode
  /** Suffixes every `data-testid` and names the Trigger and Title after it, for `Two`. */
  suffix?: string
  /** Leaves out "Before" and "After". */
  bare?: boolean
}

/** The Root and every part, between the buttons "Before" and "After". */
export function Panel(props: PanelProps) {
  const suffix = props.suffix ?? ''
  const id = (name: string) => `${name}${suffix}`
  const root = (
    <FloatingPanel.Root {...props.rootProps}>
      <FloatingPanel.Trigger data-testid={id('trigger')} {...props.triggerProps}>
        {`Open inspector${suffix}`}
      </FloatingPanel.Trigger>
      <FloatingPanel.Portal {...props.portalProps}>
        <FloatingPanel.Popup data-testid={id('popup')} {...props.popupProps}>
          <FloatingPanel.DragHandle data-testid={id('drag-handle')} {...props.dragHandleProps}>
            <FloatingPanel.Title data-testid={id('title')} {...props.titleProps}>
              {`${TITLE}${suffix}`}
            </FloatingPanel.Title>
            <FloatingPanel.Minimize data-testid={id('minimize')} {...props.minimizeProps}>
              {props.minimizeProps?.children ?? <span aria-hidden="true">_</span>}
            </FloatingPanel.Minimize>
            <FloatingPanel.Maximize data-testid={id('maximize')} {...props.maximizeProps}>
              {props.maximizeProps?.children ?? <span aria-hidden="true">□</span>}
            </FloatingPanel.Maximize>
            <FloatingPanel.Close
              data-testid={id('close')}
              aria-label={`Close inspector${suffix}`}
              {...props.closeProps}
            >
              <span aria-hidden="true">×</span>
            </FloatingPanel.Close>
          </FloatingPanel.DragHandle>
          <FloatingPanel.Body data-testid={id('body')} {...props.bodyProps}>
            <FloatingPanel.Description data-testid={id('description')}>
              {DESCRIPTION}
            </FloatingPanel.Description>
            {props.content ?? <input data-testid={id('field')} aria-label={`Name${suffix}`} />}
          </FloatingPanel.Body>
          {HANDLE_POSITIONS.map((position) => (
            <FloatingPanel.ResizeHandle
              key={position}
              data-testid={id(`resize-${position}`)}
              position={position}
              {...props.handleProps}
            />
          ))}
        </FloatingPanel.Popup>
      </FloatingPanel.Portal>
    </FloatingPanel.Root>
  )
  if (props.bare) {
    return root
  }
  return (
    <div>
      <button type="button" data-testid={id('before')}>
        {`Before${suffix}`}
      </button>
      {root}
      <button type="button" data-testid={id('after')}>
        {`After${suffix}`}
      </button>
    </div>
  )
}

/** `defaultPosition` (40, 80) and `defaultSize` 240 × 180. */
export function Basic(props: PanelProps) {
  return (
    <Panel
      {...props}
      rootProps={{ defaultPosition: POSITION, defaultSize: SIZE, ...props.rootProps }}
    />
  )
}

/** No position and no size: the Body holds a block of `width` × `height` px. */
export function Centered(props: PanelProps & { width?: number; height?: number }) {
  const { width = 200, height = 120, ...rest } = props
  return (
    <Panel
      {...rest}
      content={<div data-testid="content" style={{ width, height }} />}
      popupProps={{ style: { padding: 0, border: 0 }, ...rest.popupProps }}
    />
  )
}

export interface ControlledProps extends PanelProps {
  initialPosition?: { x: number; y: number }
  initialSize?: { width: number; height: number }
  initialStage?: Stage
  /** Never applies a change: the props stay as they are. */
  frozen?: boolean
}

/**
 * `position`, `size` and `stage` from state. Each change goes to the spies in `rootProps` first,
 * then into state unless `frozen`. Buttons outside the panel set the stage (`set-normal`,
 * `set-maximized`, `set-minimized`), the position to (10, 20) (`set-position`) and the size to
 * 300 × 200 (`set-size`).
 */
export function Controlled(props: ControlledProps) {
  const { initialPosition = POSITION, initialSize = SIZE, initialStage = 'normal', frozen } = props
  const [position, setPosition] = React.useState(initialPosition)
  const [size, setSize] = React.useState(initialSize)
  const [stage, setStage] = React.useState<Stage>(initialStage)
  const rootProps = props.rootProps ?? {}
  return (
    <div>
      <Panel
        {...props}
        rootProps={{
          ...rootProps,
          position,
          size,
          stage,
          onPositionChange(next: any, details: any) {
            rootProps.onPositionChange?.(next, details)
            if (!frozen) {
              setPosition(next)
            }
          },
          onSizeChange(next: any, details: any) {
            rootProps.onSizeChange?.(next, details)
            if (!frozen) {
              setSize(next)
            }
          },
          onStageChange(next: Stage, details: any) {
            rootProps.onStageChange?.(next, details)
            if (!frozen) {
              setStage(next)
            }
          },
        }}
      />
      {(['normal', 'maximized', 'minimized'] as const).map((name) => (
        <button key={name} type="button" data-testid={`set-${name}`} onClick={() => setStage(name)}>
          {`Set ${name}`}
        </button>
      ))}
      <button
        type="button"
        data-testid="set-position"
        onClick={() => setPosition({ x: 10, y: 20 })}
      >
        Set position
      </button>
      <button
        type="button"
        data-testid="set-size"
        onClick={() => setSize({ width: 300, height: 200 })}
      >
        Set size
      </button>
    </div>
  )
}

export interface BoundaryProps extends PanelProps {
  width?: number
  height?: number
  /** A `transform: scale()` on an ancestor of the boundary. */
  scale?: number
  /** The boundary is not the Popup's containing block: no `position` and no Portal container. */
  misplaced?: boolean
}

/**
 * An element boundary (`boundary`, 600 × 400 px, `position: relative`) holding the Portal; the Root
 * renders once the element exists.
 */
export function Boundary(props: BoundaryProps) {
  const { width = BOUNDARY.width, height = BOUNDARY.height, scale, misplaced, ...rest } = props
  const [element, setElement] = React.useState<HTMLElement | null>(null)
  const box = (
    <div
      data-testid="boundary"
      ref={setElement}
      style={{
        position: misplaced ? undefined : 'relative',
        width,
        height,
        boxSizing: 'content-box',
        padding: 0,
        border: 0,
      }}
    />
  )
  return (
    <div>
      {scale ? (
        <div data-testid="scaled" style={{ transform: `scale(${scale})`, transformOrigin: '0 0' }}>
          {box}
        </div>
      ) : (
        box
      )}
      {element ? (
        <Basic
          {...rest}
          rootProps={{ boundary: element, ...rest.rootProps }}
          portalProps={misplaced ? rest.portalProps : { container: element, ...rest.portalProps }}
        />
      ) : null}
    </div>
  )
}

/** `minSize` 150 × 120 and `maxSize` 320 × 260 around `defaultSize`. */
export function Constrained(props: PanelProps) {
  return (
    <Basic
      {...props}
      rootProps={{
        minSize: { width: 150, height: 120 },
        maxSize: { width: 320, height: 260 },
        ...props.rootProps,
      }}
    />
  )
}

/** `draggable` and `resizable` false. */
export function Fixed(props: PanelProps) {
  return <Basic {...props} rootProps={{ draggable: false, resizable: false, ...props.rootProps }} />
}

/** Two Roots: test ids without a suffix, then with `-2`; the second at (300, 300). */
export function Two(props: { first?: PanelProps; second?: PanelProps }) {
  return (
    <div>
      <Basic {...props.first} />
      <Basic
        suffix="-2"
        {...props.second}
        rootProps={{ defaultPosition: { x: 120, y: 300 }, ...props.second?.rootProps }}
      />
    </div>
  )
}

/** A modal Dialog (Trigger "Open dialog") whose Popup holds a Floating Panel Root. */
export function InDialog(props: PanelProps) {
  return (
    <Dialog.Root>
      <Dialog.Trigger data-testid="dialog-trigger">Open dialog</Dialog.Trigger>
      <Dialog.Portal>
        <Dialog.Popup data-testid="dialog-popup">
          <Dialog.Title>Settings</Dialog.Title>
          <input data-testid="dialog-field" aria-label="Dialog field" />
          <Basic bare {...props} />
        </Dialog.Popup>
      </Dialog.Portal>
    </Dialog.Root>
  )
}

/** A Select (Trigger `select-trigger`, options Apple and Banana) in the Body. */
export function Nested(props: PanelProps) {
  return (
    <Basic
      {...props}
      content={
        <Select.Root defaultValue="apple">
          <Select.Trigger data-testid="select-trigger" aria-label="Fruit">
            <Select.Value />
          </Select.Trigger>
          <Select.Portal>
            <Select.Positioner>
              <Select.Popup data-testid="select-popup">
                <Select.Item value="apple">
                  <Select.ItemText>Apple</Select.ItemText>
                </Select.Item>
                <Select.Item value="banana">
                  <Select.ItemText>Banana</Select.ItemText>
                </Select.Item>
              </Select.Popup>
            </Select.Positioner>
          </Select.Portal>
        </Select.Root>
      }
    />
  )
}

/** `Basic` with `defaultOpen`. */
export function Server(props: PanelProps) {
  return <Basic {...props} rootProps={{ defaultOpen: true, ...props.rootProps }} />
}

// ---------------------------------------------------------------------------------------------
// Queries

const byId = (name: string) => screen.getByTestId(name)

export const popup = (suffix = '') => byId(`popup${suffix}`)
export const queryPopup = (suffix = '') => screen.queryByTestId(`popup${suffix}`)
export const trigger = (suffix = '') => byId(`trigger${suffix}`)
export const dragHandle = (suffix = '') => byId(`drag-handle${suffix}`)
export const minimize = (suffix = '') => byId(`minimize${suffix}`)
export const maximize = (suffix = '') => byId(`maximize${suffix}`)
export const close = (suffix = '') => byId(`close${suffix}`)
export const body = (suffix = '') => byId(`body${suffix}`)
export const field = (suffix = '') => byId(`field${suffix}`)
export const resizeHandle = (position: HandlePosition, suffix = '') =>
  byId(`resize-${position}${suffix}`)
export const before = () => byId('before')
export const after = () => byId('after')

/**
 * Opens the panel from its Trigger with a click and waits for the initial focus, which lands on
 * the Popup a frame after it mounts.
 */
export async function openPanel(user: any, suffix = '') {
  await user.click(trigger(suffix))
  await waitFor(() => {
    expect(queryPopup(suffix)).toHaveFocus()
  })
  return popup(suffix)
}

// ---------------------------------------------------------------------------------------------
// Geometry

const px = (value: string) => (value === '' ? NaN : Number.parseFloat(value))

/** The rendered rect from the Popup's inline `left`, `top`, `width` and `height`. */
export function inlineRect(element: HTMLElement = popup()) {
  return {
    x: px(element.style.left),
    y: px(element.style.top),
    width: px(element.style.width),
    height: px(element.style.height),
  }
}

/** A CSS variable of an element in px (`NaN` when absent). */
export const cssVar = (element: HTMLElement, name: string) =>
  px(element.style.getPropertyValue(name).trim())

/** The viewport boundary's box: the document element's client size. */
export function viewportSize() {
  const root = document.documentElement
  return { width: root.clientWidth, height: root.clientHeight }
}

/** The Popup's border box in client coordinates. */
export const box = (element: HTMLElement = popup()) => element.getBoundingClientRect()

/** Values of a spy's calls (first argument). */
export const values = (spy: { mock: { calls: any[][] } }) => spy.mock.calls.map((call) => call[0])
/** Reasons of a spy's calls (`eventDetails.reason`). */
export const reasons = (spy: { mock: { calls: any[][] } }) =>
  spy.mock.calls.map((call) => call[1]?.reason)

// ---------------------------------------------------------------------------------------------
// Pointer gestures: synthetic pointer events with stubbed capture, as Splitter's and Image
// Cropper's.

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

/**
 * Synthetic pointer events have no active pointer to capture, so the capture methods are replaced
 * by spies; moves and the release are fired on the pressed element, where capture sends them.
 */
export function stubPointerCapture() {
  const set = vi.fn()
  const restore = [
    patch(Element.prototype, 'setPointerCapture', { writable: true, value: set }),
    patch(Element.prototype, 'hasPointerCapture', { writable: true, value: vi.fn(() => false) }),
    patch(Element.prototype, 'releasePointerCapture', { writable: true, value: vi.fn() }),
  ]
  return {
    setPointerCapture: set,
    restore: () => restore.forEach((undo) => undo()),
  }
}

/** Replaces the document element's client size, as a viewport resize would. */
export function stubViewport(width: number, height: number) {
  const root = document.documentElement
  const restore = [
    patch(root, 'clientWidth', { get: () => width }),
    patch(root, 'clientHeight', { get: () => height }),
  ]
  return () => restore.forEach((undo) => undo())
}

export const MOUSE = { pointerType: 'mouse', pointerId: 1, isPrimary: true, button: 0 }
export const SECOND = { pointerType: 'touch', pointerId: 12, isPrimary: false, button: 0 }

let clock = 100

/** The centre of an element, in client coordinates. */
export function centreOf(element: Element) {
  const rect = element.getBoundingClientRect()
  return { clientX: rect.left + rect.width / 2, clientY: rect.top + rect.height / 2 }
}

/**
 * Presses `target` at its centre and returns `move(dx, dy)`, `release()`, `cancel()` and
 * `lose()` (a `lostpointercapture`), each fired on `target` with the pointer `init`.
 */
export async function press(target: Element, pointer: Record<string, any> = MOUSE) {
  const start = centreOf(target)
  const last = { ...start }
  clock += 1000
  const notPrevented = await act(() =>
    firePointer.down(target, { ...pointer, buttons: 1, ...start, timeStamp: clock }),
  )
  return {
    notPrevented,
    async move(dx: number, dy: number) {
      clock += 16
      last.clientX = start.clientX + dx
      last.clientY = start.clientY + dy
      await act(() => {
        firePointer.move(target, { ...pointer, buttons: 1, ...last, timeStamp: clock })
      })
    },
    async release() {
      clock += 16
      await act(() => {
        firePointer.up(target, { ...pointer, buttons: 0, ...last, timeStamp: clock })
      })
    },
    async cancel() {
      await act(() => {
        fireEvent.pointerCancel(target, { ...pointer, ...last })
      })
    },
    async lose() {
      await act(() => {
        fireEvent(target, new PointerEvent('lostpointercapture', { ...pointer, bubbles: true }))
      })
    },
  }
}

/** Presses, moves by (dx, dy) and releases. */
export async function dragBy(target: Element, dx: number, dy: number) {
  const gesture = await press(target)
  await gesture.move(dx, dy)
  await gesture.release()
}

// ---------------------------------------------------------------------------------------------
// Keys

export async function focus(element: HTMLElement) {
  await act(() => element.focus())
}

/** A `keydown`; `true` when nothing called `preventDefault()`. */
export async function keyDown(target: HTMLElement, key: string, init: Record<string, any> = {}) {
  return fireEvent.keyDown(target, { key, ...init })
}

export async function keyUp(target: HTMLElement, key: string, init: Record<string, any> = {}) {
  return fireEvent.keyUp(target, { key, ...init })
}

/** `keydown` then `keyup` of one key; returns the `keydown`'s `dispatchEvent` result. */
export async function pressKey(target: HTMLElement, key: string, init: Record<string, any> = {}) {
  const notPrevented = await keyDown(target, key, init)
  await keyUp(target, key, init)
  return notPrevented
}

/**
 * Records the Popup's inline style after every change from now on, so a test can check that no
 * intermediate rect was rendered.
 */
export function recordStyles(element: HTMLElement) {
  const styles: string[] = []
  const observer = new MutationObserver(() => {
    styles.push(element.getAttribute('style') ?? '')
  })
  observer.observe(element, { attributes: true, attributeFilter: ['style'] })
  return {
    styles,
    stop: () => observer.disconnect(),
  }
}

/**
 * The inline style each Popup had when it was inserted, recorded from now on: the first style
 * mutation's old value, or the style at insertion when it never changed.
 */
export function recordInsertedStyle(testId: string) {
  const first: { style: string | null } = { style: null }
  const observer = new MutationObserver((records) => {
    for (const record of records) {
      if (first.style !== null) {
        return
      }
      if (record.type === 'childList') {
        for (const node of Array.from(record.addedNodes)) {
          const element =
            node instanceof HTMLElement
              ? node.matches(`[data-testid="${testId}"]`)
                ? node
                : node.querySelector(`[data-testid="${testId}"]`)
              : null
          if (element) {
            const later = records.find(
              (other) =>
                other.type === 'attributes' &&
                other.target === element &&
                other.attributeName === 'style',
            )
            first.style = later ? later.oldValue : element.getAttribute('style')
            return
          }
        }
      }
    }
  })
  observer.observe(document.body, {
    childList: true,
    subtree: true,
    attributes: true,
    attributeOldValue: true,
    attributeFilter: ['style'],
  })
  return {
    get style() {
      return first.style
    },
    stop: () => observer.disconnect(),
  }
}
