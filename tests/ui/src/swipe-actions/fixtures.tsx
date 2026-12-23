import * as React from 'react'
import * as SwipeActionsModule from '@base-ui/react/swipe-actions'
import { afterEach, beforeEach, vi } from 'vitest'
import { firePointer, isJSDOM } from '#test-utils'
import { act, fireEvent, screen } from '@mui/internal-test-utils'

/**
 * Shared by the SwipeActions suite. Upstream has no swipeable row: the suite is the spec.
 *
 * Test ids: `before`, `after`, and per row `<id>` (the Root), `<id>-content`, `<id>-link`,
 * `<id>-input`, `<id>-more`, `<id>-start`, `<id>-end` (the Actions), `<id>-pin`, `<id>-archive`,
 * `<id>-delete`. In jsdom the Root is `WIDTHS.root` wide and each Actions box as wide as `WIDTHS`
 * says; in a browser `STYLE` lays them out at the same widths.
 */
export const SwipeActions = (SwipeActionsModule as Record<string, any>).SwipeActions
export const ported = SwipeActions != null

export const WIDTHS = { root: 400, start: 80, end: 160 }
const FROM = 200

const STYLE = `
  .swipe-test-root { display: block; position: relative; overflow: clip; width: ${WIDTHS.root}px; height: 40px }
  .swipe-test-content { display: block; position: relative; z-index: 1; height: 40px; background: white;
    translate: var(--swipe-actions-offset, 0) 0 }
  .swipe-test-actions { position: absolute; inset-block: 0; display: flex }
  .swipe-test-actions[data-side='start'] { inset-inline-start: 0 }
  .swipe-test-actions[data-side='end'] { inset-inline-end: 0 }
  .swipe-test-action { box-sizing: border-box; width: 80px; padding: 0; border: 0 }
`

export interface RowProps {
  id?: string
  rootProps?: Record<string, any>
  /** Whether the row has Actions at the start (Pin). */
  start?: boolean
  trigger?: Record<string, any> | null
  pinProps?: Record<string, any>
  archiveProps?: Record<string, any>
  deleteProps?: Record<string, any>
}

export function Row(props: RowProps) {
  const { id = 'row', start = true, trigger = {} } = props
  return (
    <SwipeActions.Root data-testid={id} className="swipe-test-root" {...props.rootProps}>
      {start ? (
        <SwipeActions.Actions
          side="start"
          data-testid={`${id}-start`}
          className="swipe-test-actions"
        >
          <SwipeActions.Action
            data-testid={`${id}-pin`}
            className="swipe-test-action"
            {...props.pinProps}
          >
            Pin
          </SwipeActions.Action>
        </SwipeActions.Actions>
      ) : null}
      <SwipeActions.Content data-testid={`${id}-content`} className="swipe-test-content">
        <a data-testid={`${id}-link`} href="#report">
          Report.pdf
        </a>
        <input data-testid={`${id}-input`} aria-label="Note" />
        {trigger ? (
          <SwipeActions.Trigger
            data-testid={`${id}-more`}
            aria-label="More actions for Report.pdf"
            {...trigger}
          >
            More
          </SwipeActions.Trigger>
        ) : null}
      </SwipeActions.Content>
      <SwipeActions.Actions data-testid={`${id}-end`} className="swipe-test-actions">
        <SwipeActions.Action
          data-testid={`${id}-archive`}
          className="swipe-test-action"
          {...props.archiveProps}
        >
          Archive
        </SwipeActions.Action>
        <SwipeActions.Action
          data-testid={`${id}-delete`}
          className="swipe-test-action"
          {...props.deleteProps}
        >
          Delete
        </SwipeActions.Action>
      </SwipeActions.Actions>
    </SwipeActions.Root>
  )
}

/** A row between two buttons, with the styles a browser needs to lay it out. */
export function Page(props: RowProps & { children?: React.ReactNode }) {
  const { children, ...row } = props
  return (
    <div>
      <style>{STYLE}</style>
      <button type="button" data-testid="before">
        Before
      </button>
      {children ?? <Row {...row} />}
      <button type="button" data-testid="after">
        After
      </button>
    </div>
  )
}

export const byId = (testId: string) => screen.getByTestId(testId)
export const offset = (id = 'row') => byId(id).style.getPropertyValue('--swipe-actions-offset')

export async function focus(element: HTMLElement) {
  await act(async () => element.focus())
}

export async function press(element: Element, key: string) {
  let unprevented = true
  await act(async () => {
    unprevented = fireEvent.keyDown(element, { key })
  })
  return unprevented
}

export async function click(element: Element, detail = 1) {
  let unprevented = true
  await act(async () => {
    unprevented = fireEvent.click(element, { detail })
  })
  return unprevented
}

let time = 1000

function init(x: number, y: number, pointerType: string, buttons: number) {
  return {
    pointerType,
    pointerId: 7,
    isPrimary: true,
    button: 0,
    buttons,
    clientX: x,
    clientY: y,
    timeStamp: time,
  }
}

/** Puts a pointer down on `target` and moves it slowly through `deltas`, so only distance counts. */
export async function drag(
  target: Element,
  deltas: number[],
  options: { pointerType?: string; dy?: number; from?: number } = {},
) {
  const { pointerType = 'touch', dy = 0, from = FROM } = options
  const at = (delta: number, buttons = 1) => init(from + delta, 100 + dy, pointerType, buttons)
  time += 1000
  await act(async () => {
    firePointer.down(target, init(from, 100, pointerType, 1))
  })
  for (const delta of deltas) {
    time += 100
    await act(async () => {
      firePointer.move(target, at(delta))
    })
  }
  const last = deltas.at(-1) ?? 0
  return {
    async release() {
      time += 500
      await act(async () => {
        firePointer.up(target, at(last, 0))
      })
    },
    async cancel() {
      await act(async () => {
        fireEvent.pointerCancel(target, at(last, 0))
      })
    },
  }
}

export async function swipe(target: Element, delta: number, options?: Parameters<typeof drag>[2]) {
  const gesture = await drag(target, [delta / 2, delta], options)
  await gesture.release()
}

/** jsdom has no layout: the Root's and the Actions' widths are `WIDTHS`. */
export function useWidths() {
  let original: PropertyDescriptor | undefined
  beforeEach(() => {
    if (!isJSDOM) {
      return
    }
    original = Object.getOwnPropertyDescriptor(HTMLElement.prototype, 'offsetWidth')
    Object.defineProperty(HTMLElement.prototype, 'offsetWidth', {
      configurable: true,
      get(this: HTMLElement) {
        if (this.classList.contains('swipe-test-root')) return WIDTHS.root
        if (!this.classList.contains('swipe-test-actions')) return 0
        return this.dataset.side === 'start' ? WIDTHS.start : WIDTHS.end
      },
    })
  })
  afterEach(() => {
    vi.restoreAllMocks()
    if (original) {
      Object.defineProperty(HTMLElement.prototype, 'offsetWidth', original)
      original = undefined
    }
  })
}
