import { vi } from 'vitest'
import { Splitter } from '@base-ui/react/splitter'
import { act, screen } from '@mui/internal-test-utils'

/**
 * Shared by the Splitter suites. Upstream has no Splitter: `docs/design/log/splitter.md` (the
 * decisions, which win) and section 5 of `splitter-research.md` are the spec.
 *
 * The panels share `size` pixels on the layout axis (1000 by default, so 1% is 10px); each
 * Separator is 10px across and the Root is sized to hold them. jsdom has no layout, so it sizes
 * nothing and only percent constraints apply there: the tests that drag, use units other than
 * percent or resize the container run in Chromium only.
 */
export const SHARED = 1000
export const SEPARATOR = 10

export interface PanelSpec {
  /** The Panel's `value`; omitted, the Panel gets a generated key and `panel-<index>` as test id. */
  value?: string
  props?: Record<string, any>
}

export interface SplitterProps {
  /** Panels in DOM order, with a Separator between each pair; `['a', 'b']` by default. */
  panels?: Array<string | PanelSpec>
  rootProps?: Record<string, any>
  /** Props of the Separator at each index. */
  separatorProps?: Record<number, Record<string, any>>
  /** The space the panels share on the layout axis, in pixels. */
  size?: number
  /** A button "Action <key>" in every panel. */
  actions?: boolean
  /** Buttons "before" and "after" outside the Root. */
  around?: boolean
  /** Names each panel "Panel <KEY>" with `aria-label`, which the Separators take; true by default. */
  labels?: boolean
}

const panelSpec = (panel: string | PanelSpec): PanelSpec =>
  typeof panel === 'string' ? { value: panel } : panel

const testIdOf = (panel: PanelSpec, index: number) => `panel-${panel.value ?? index}`

/**
 * A Root with its panels and a Separator between each pair. Parts have test ids: `root`,
 * `panel-<key>` and `separator-<index>`.
 */
export function TestSplitter(props: SplitterProps) {
  const {
    panels = ['a', 'b'],
    rootProps = {},
    separatorProps = {},
    size = SHARED,
    actions = false,
    around = false,
    labels = true,
  } = props
  const specs = panels.map(panelSpec)
  const vertical = rootProps.orientation === 'vertical'
  const length = `${size + SEPARATOR * (specs.length - 1)}px`
  const rootStyle = vertical
    ? { height: length, width: '200px' }
    : { width: length, height: '100px' }
  const children: any[] = []
  specs.forEach((panel, index) => {
    const testId = testIdOf(panel, index)
    if (index > 0) {
      const separatorIndex = index - 1
      children.push(
        <Splitter.Separator
          key={`separator-${panel.value ?? index}`}
          data-testid={`separator-${separatorIndex}`}
          style={{ flex: `0 0 ${SEPARATOR}px` }}
          {...separatorProps[separatorIndex]}
        />,
      )
    }
    children.push(
      <Splitter.Panel
        key={testId}
        value={panel.value}
        data-testid={testId}
        aria-label={labels ? `Panel ${(panel.value ?? String(index)).toUpperCase()}` : undefined}
        {...panel.props}
      >
        {actions ? (
          <button type="button" data-testid={`action-${panel.value ?? index}`}>
            Action {panel.value ?? index}
          </button>
        ) : null}
      </Splitter.Panel>,
    )
  })
  return (
    <div>
      {around ? (
        <button type="button" data-testid="before">
          before
        </button>
      ) : null}
      <Splitter.Root data-testid="root" style={rootStyle} {...rootProps}>
        {children}
      </Splitter.Root>
      {around ? (
        <button type="button" data-testid="after">
          after
        </button>
      ) : null}
    </div>
  )
}

export const root = () => screen.getByTestId('root')
export const panel = (key: string) => screen.getByTestId(`panel-${key}`)
export const separator = (index = 0) => screen.getByTestId(`separator-${index}`)
export const separators = () =>
  Array.from(document.querySelectorAll<HTMLElement>('[data-testid^="separator-"]'))

/** A Panel's size as its inline `flex-grow` renders it, in percent. */
export const sizeOf = (key: string) => Number(panel(key).style.flexGrow)

/** A Panel's rendered size on the horizontal axis, in pixels. */
export const widthOf = (key: string) => panel(key).getBoundingClientRect().width

/** A layout with each size rounded to two decimals, so pixel conversions compare exactly. */
export const rounded = (layout: Record<string, number>) =>
  Object.fromEntries(
    Object.entries(layout).map(([key, value]) => [key, Math.round(value * 100) / 100]),
  )

/** Emitted layouts (rounded) and reasons, in order. */
export const values = (spy: { mock: { calls: any[][] } }) =>
  spy.mock.calls.map((call) => rounded(call[0]))
export const reasons = (spy: { mock: { calls: any[][] } }) =>
  spy.mock.calls.map((call) => call[1].reason)

/** The default `aria-valuetext` for a size in percent, in the runtime's locale. */
export const percentText = (size: number, locale?: string) =>
  new Intl.NumberFormat(locale, { style: 'percent', maximumFractionDigits: 0 }).format(size / 100)

/**
 * A `keydown` on an element that may not be focusable (a static Separator, a Panel), which
 * `fireEvent.keyDown` of `@mui/internal-test-utils` refuses unless the target is the active element.
 */
export async function keyDown(element: HTMLElement, key: string) {
  await act(async () => {
    element.dispatchEvent(new KeyboardEvent('keydown', { key, bubbles: true, cancelable: true }))
  })
}

export async function focus(element: HTMLElement) {
  await act(async () => {
    element.focus()
  })
}

const POINTER_CAPTURE = ['setPointerCapture', 'hasPointerCapture', 'releasePointerCapture'] as const

/**
 * Synthetic pointer events have no active pointer to capture, so the capture methods are replaced
 * for the drag tests, as upstream Slider's tests do. The moves and the release are fired on the
 * Separator, where capture would send them.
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

export async function wait(milliseconds: number) {
  await new Promise<void>((resolve) => {
    setTimeout(resolve, milliseconds)
  })
}
