import * as React from 'react'
import { Composite } from '@base-ui/react/composite'
import { act, flushMicrotasks, screen } from '@mui/internal-test-utils'

/**
 * Shared by the Composite suites. Upstream exports no Composite: the decisions in
 * `docs/design/log/composite.md` are the spec of the public parts, and upstream's
 * `CompositeRoot.test.tsx` stays the spec of the engine.
 *
 * `Group` renders one `Composite.Item` per label (test id `item-<label>`, the label as its text)
 * inside a `Composite.Root` (test id `root`); `rootProps` go to the Root, `itemProps[label]` to that
 * Item, `wrapperProps` to the `div` around the Root (an ancestor's `onKeyDown`), and `around` adds
 * the buttons `before` and `after` outside the Root. `ControlledGroup` holds `highlightedIndex` in
 * state and passes every request to `onHighlightedIndexChange` before applying it, unless canceled.
 */
export const LABELS = ['A', 'B', 'C']

export interface GroupProps {
  labels?: string[]
  rootProps?: Record<string, any>
  itemProps?: Record<string, Record<string, any>>
  wrapperProps?: Record<string, any>
  around?: boolean
}

export function Group(props: GroupProps) {
  const {
    labels = LABELS,
    rootProps = {},
    itemProps = {},
    wrapperProps = {},
    around = false,
  } = props
  return (
    <div {...wrapperProps}>
      {around ? (
        <button type="button" data-testid="before">
          before
        </button>
      ) : null}
      <Composite.Root data-testid="root" {...rootProps}>
        {labels.map((label) => (
          <Composite.Item key={label} data-testid={`item-${label}`} {...itemProps[label]}>
            {label}
          </Composite.Item>
        ))}
      </Composite.Root>
      {around ? (
        <button type="button" data-testid="after">
          after
        </button>
      ) : null}
    </div>
  )
}

export interface ControlledGroupProps extends GroupProps {
  initial?: number
  onHighlightedIndexChange?: (index: number, details: any) => void
}

export function ControlledGroup(props: ControlledGroupProps) {
  const { initial = 0, onHighlightedIndexChange, rootProps = {}, ...rest } = props
  const [highlightedIndex, setHighlightedIndex] = React.useState(initial)
  return (
    <Group
      {...rest}
      rootProps={{
        ...rootProps,
        highlightedIndex,
        onHighlightedIndexChange: (index: number, details: any) => {
          onHighlightedIndexChange?.(index, details)
          if (!details.isCanceled) {
            setHighlightedIndex(index)
          }
        },
      }}
    />
  )
}

/** Labels 1 to `count`, for a grid. */
export const cells = (count: number) => Array.from({ length: count }, (_, index) => `${index + 1}`)

export const root = () => screen.getByTestId('root')
export const item = (label: string) => screen.getByTestId(`item-${label}`)

/** The labels of the items with `tabindex="0"`, in DOM order. */
export const tabStops = () =>
  Array.from(document.querySelectorAll('[data-testid^="item-"][tabindex="0"]')).map((element) =>
    element.getAttribute('data-testid')!.slice('item-'.length),
  )

/** The label of the focused item, or the focused element's test id. */
export const focused = () => {
  const testId = document.activeElement?.getAttribute('data-testid') ?? null
  return testId?.startsWith('item-') ? testId.slice('item-'.length) : testId
}

/** The reasons of every `onHighlightedIndexChange` call, in order. */
export const reasons = (spy: { mock: { calls: any[][] } }) =>
  spy.mock.calls.map((call) => call[1].reason)

export async function focus(element: HTMLElement) {
  await act(() => element.focus())
}

/**
 * A `keydown` of `key` dispatched on `target` (the focused element by default) inside one `act`
 * that also runs the microtask the Root focuses in; `true` when nothing called `preventDefault()`.
 * A plain DOM dispatch, so the target need not be the active element (an item that cannot take
 * focus, the Root itself).
 */
export async function press(
  key: string,
  init: Record<string, any> = {},
  target: Element = document.activeElement!,
) {
  let notPrevented = true
  await act(async () => {
    notPrevented = target.dispatchEvent(
      new KeyboardEvent('keydown', { key, bubbles: true, cancelable: true, ...init }),
    )
  })
  await flushMicrotasks()
  return notPrevented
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
