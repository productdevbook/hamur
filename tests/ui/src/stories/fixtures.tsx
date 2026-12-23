import * as React from 'react'
import { afterEach, beforeEach, vi } from 'vitest'
import { Stories } from '@base-ui/react/stories'
import { act, screen } from '@mui/internal-test-utils'
import { settle } from '../neutral/timing'

/**
 * Shared by the Stories suite. Upstream has no story viewer: the suite is the spec.
 *
 * Elements are found by `data-testid`: `root`, `progress`, `play`, `mute`, `viewport`, `previous`,
 * `next`, then `segment-`, `item-` and `video-` followed by the index.
 */

export const DURATION = 1600
export const PROGRESS = '--stories-progress'

export interface Story {
  duration?: number
  /** Renders a `video` with a source in the Item. */
  video?: boolean
  content?: React.ReactNode
}

export interface ViewerProps {
  rootProps?: Record<string, any>
  stories?: Story[]
  /** Whether the AutoplayControl is rendered. */
  control?: boolean
  /** Rendered in the Root, after Next. */
  extra?: React.ReactNode
}

const THREE: Story[] = [{}, {}, {}]

export function Viewer(props: ViewerProps) {
  const stories = props.stories ?? THREE
  return (
    <Stories.Root
      data-testid="root"
      aria-label="Lisbon"
      count={stories.length}
      duration={DURATION}
      {...props.rootProps}
    >
      <Stories.Progress data-testid="progress">
        {stories.map((_, index) => (
          <Stories.ProgressSegment key={index} data-testid={`segment-${index}`} index={index} />
        ))}
      </Stories.Progress>
      {props.control === false ? null : <Stories.AutoplayControl data-testid="play" />}
      <Stories.MuteButton data-testid="mute" />
      <Stories.Viewport data-testid="viewport">
        {stories.map((story, index) => (
          <Stories.Item
            key={index}
            data-testid={`item-${index}`}
            index={index}
            duration={story.duration}
          >
            {story.video ? (
              <video data-testid={`video-${index}`} src={`story-${index}.webm`} playsInline />
            ) : null}
            {story.content}
          </Stories.Item>
        ))}
      </Stories.Viewport>
      <Stories.Previous data-testid="previous" />
      <Stories.Next data-testid="next" />
      {props.extra}
    </Stories.Root>
  )
}

export const byTestId = (testId: string) => screen.getByTestId(testId)
export const root = () => byTestId('root')
export const playControl = () => byTestId('play')
export const muteButton = () => byTestId('mute')
export const viewport = () => byTestId('viewport')
export const previous = () => byTestId('previous')
export const next = () => byTestId('next')
export const item = (index: number) => byTestId(`item-${index}`)
export const segment = (index: number) => byTestId(`segment-${index}`)
export const video = (index: number) => byTestId(`video-${index}`) as HTMLVideoElement

/** The index of the Item that is shown. */
export const current = () =>
  screen.getAllByTestId(/^item-\d+$/).findIndex((element) => !element.hasAttribute('hidden'))

export async function dispatch(target: EventTarget, event: Event) {
  let unprevented = true
  await act(async () => {
    unprevented = target.dispatchEvent(event)
  })
  await settle()
  return unprevented
}

export function keyDown(target: EventTarget, init: KeyboardEventInit) {
  return dispatch(
    target,
    new KeyboardEvent('keydown', { bubbles: true, cancelable: true, ...init }),
  )
}

export function pointer(target: EventTarget, type: string, init: PointerEventInit = {}) {
  return dispatch(
    target,
    new PointerEvent(type, {
      bubbles: true,
      cancelable: true,
      isPrimary: true,
      pointerId: 1,
      pointerType: 'touch',
      button: 0,
      ...init,
    }),
  )
}

/** The click a browser fires for a pointer; `detail` tells it from a keyboard's. */
export function click(element: Element) {
  return dispatch(element, new MouseEvent('click', { bubbles: true, cancelable: true, detail: 1 }))
}

/** Focus as a keyboard gives it. Firefox alone reads `focusVisible`, and needs it for a script's focus. */
export async function focus(element: HTMLElement) {
  await act(async () => element.focus({ focusVisible: true } as FocusOptions))
  await settle()
}

export async function blur(element: HTMLElement) {
  await act(async () => element.blur())
  await settle()
}

/** Focus as a press gives it, which is not keyboard focus. */
export async function focusByPointer(element: HTMLElement) {
  await pointer(element, 'pointerdown', { pointerType: 'mouse' })
  await focus(element)
  await pointer(element, 'pointerup', { pointerType: 'mouse' })
}

/** The clock of the component: frames, `performance.now()` and timeouts. */
export function useStoriesClock() {
  beforeEach(() => {
    vi.useFakeTimers({
      toFake: [
        'setTimeout',
        'clearTimeout',
        'requestAnimationFrame',
        'cancelAnimationFrame',
        'performance',
      ],
    })
  })
  afterEach(() => {
    vi.useRealTimers()
  })
}

/**
 * Stands in for `IntersectionObserver`, which jsdom has not: the Root is on the screen until a
 * test says it is not.
 */
export function useScreen() {
  const observers = new Set<(isIntersecting: boolean) => void>()
  let visible = true
  beforeEach(() => {
    visible = true
    vi.stubGlobal(
      'IntersectionObserver',
      class {
        private report: (isIntersecting: boolean) => void
        constructor(callback: (entries: { isIntersecting: boolean }[]) => void) {
          this.report = (isIntersecting) => callback([{ isIntersecting }])
        }
        observe() {
          observers.add(this.report)
          queueMicrotask(() => this.report(visible))
        }
        unobserve() {}
        disconnect() {
          observers.delete(this.report)
        }
      },
    )
  })
  afterEach(() => {
    observers.clear()
    vi.unstubAllGlobals()
  })
  return async (isIntersecting: boolean) => {
    visible = isIntersecting
    await act(async () => {
      observers.forEach((report) => report(isIntersecting))
    })
    await settle()
  }
}
