import {
  FOLLOW_PRESS_PAUSE,
  getFollowDistance,
  getFollowElementTarget,
  isFollowReaderMove,
  reduceFollow,
  settleFollow,
} from '@hamur/ui-core'
import type { FollowReading, FollowState } from '@hamur/ui-core'
import { addEventListener } from '@hamur/ui-utils/addEventListener'
import { ownerDocument, ownerWindow } from '@hamur/ui-utils/owner'
import { contains, getTarget } from '@hamur/ui-utils/shadowDom'
import { Timeout } from './popups/timeout'

/** What the scroller is kept at: its end, or the element the function returns. */
export type FollowTarget = 'end' | (() => Element | null)

/** Another component that owns the scroll position (a Virtualizer): it is asked for every write. */
export interface FollowWriter {
  /** The reading in its own geometry, `null` while it has none. */
  read(): FollowReading | null
  /** Goes to the target at once. */
  write(): void
}

export interface FollowParams {
  target: FollowTarget
  /** Where an element target goes, as a part of the viewport from its start. `0` by default. */
  align?: number | undefined
  /** How far the reader scrolls off the target before it is released, in px. */
  threshold: number
  /** Whether returning to the target follows it again. */
  reattach: boolean
  isFollowing(): boolean
  /** Asks for a change; the controller goes on with what `isFollowing()` returns after it. */
  onFollowingChange(following: boolean, event: Event | undefined): void
  /** Called after every reading: with the scroll event, or without one after a write or a resize. */
  onRead?: ((reading: FollowReading, event: Event | undefined) => void) | undefined
  /** Called after a size change while released, when the reader's place may need a correction. */
  onReleasedUpdate?: (() => void) | undefined
  getWriter?: (() => FollowWriter | null) | undefined
}

/** Scrolls to a position at once, whatever the element's `scroll-behavior`. */
export function scrollToInstantly(scroller: Element, top: number) {
  if (typeof scroller.scrollTo === 'function') {
    scroller.scrollTo({ top, behavior: 'instant' as ScrollBehavior })
  } else {
    scroller.scrollTop = top
  }
}

/** A press on the scrollbar scrolls: it selects and opens nothing. */
function isOnScrollbar(viewport: HTMLElement, event: PointerEvent) {
  if (getTarget(event) !== viewport) return false
  const rect = viewport.getBoundingClientRect()
  const x = event.clientX - rect.left - viewport.clientLeft
  const y = event.clientY - rect.top - viewport.clientTop
  return x < 0 || y < 0 || x > viewport.clientWidth || y > viewport.clientHeight
}

const px = (value: string) => Number.parseFloat(value) || 0

/**
 * Keeps a scroller at its end, or at an element, as its content and its own size change, and tells
 * when the reader scrolls off it or comes back (core's `reduceFollow`). It writes only while
 * following, in the `ResizeObserver` callback, so no frame shows the target out of place, and it
 * holds its writes while a pointer is down (a text selection) and for a moment after a press.
 */
export class FollowController {
  private viewport: HTMLElement | null = null
  private content: HTMLElement | null = null
  private state: FollowState | null = null
  private observer: ResizeObserver | null = null
  private stops: (() => void)[] = []
  private holds = 0
  private pressed: Element | null = null
  private readonly pressTimeout = new Timeout()
  private readonly pointerTimeout = new Timeout()
  private releasePointer: (() => void) | null = null
  private releaseHold: (() => void) | null = null
  private ownAnchor: { value: string; priority: string } | null = null
  private anchoringSuspended = false
  private wasFollowing = false

  constructor(private readonly getParams: () => FollowParams) {}

  /** Whether the writes are held: a pointer is down, a press was just made, or a caller holds them. */
  get held() {
    return this.holds > 0 || this.pressTimeout.isStarted()
  }

  /** The scroller, `null` to let go of it. While following it is written to the target at once. */
  setViewport(viewport: HTMLElement | null) {
    if (this.viewport === viewport) return
    this.disconnect()
    this.viewport = viewport
    if (!viewport) return
    const win = ownerWindow(viewport) as Window & typeof globalThis
    if (typeof win.ResizeObserver === 'function') {
      this.observer = new win.ResizeObserver(() => this.update())
      this.observer.observe(viewport)
      if (this.content) this.observer.observe(this.content)
    }
    this.stops.push(
      addEventListener(viewport, 'scroll', (event) => this.read(event), { passive: true }),
      addEventListener(viewport, 'pointerdown', (event) => this.onPointerDown(event), {
        capture: true,
        passive: true,
      }),
      addEventListener(viewport, 'click', (event) => this.pause(getTarget(event) as Element), {
        capture: true,
      }),
    )
    this.wasFollowing = this.getParams().isFollowing()
    this.syncScrollAnchoring()
    if (this.wasFollowing) this.write('instant')
    else this.rest()
  }

  /** The box whose size is the content's. */
  setContent(content: HTMLElement | null) {
    if (this.content === content) return
    if (this.content) this.observer?.unobserve(this.content)
    this.content = content
    if (content) this.observer?.observe(content)
  }

  private disconnect() {
    for (const stop of this.stops.splice(0)) stop()
    this.observer?.disconnect()
    this.observer = null
    this.releasePointer?.()
    this.pointerTimeout.clear()
    this.pressTimeout.clear()
    this.holds = 0
    this.pressed = null
    this.restoreScrollAnchoring()
    this.state = null
  }

  dispose() {
    this.disconnect()
    this.viewport = null
    this.content = null
  }

  // -------------------------------------------------------------------------------------------
  // Reading

  /** The position, the target and the range now; `null` without a scroller that has a size. */
  measure(): FollowReading | null {
    const { viewport } = this
    if (!viewport || viewport.clientHeight === 0) return null
    const { target, align = 0, getWriter } = this.getParams()
    const writer = target === 'end' ? getWriter?.() : null
    if (writer) return writer.read()
    const max = Math.max(0, viewport.scrollHeight - viewport.clientHeight)
    // An overscroll bounce reads as the edge.
    const position = Math.min(max, Math.max(0, viewport.scrollTop))
    if (target === 'end') return { position, target: max, max }
    const element = target()
    if (!element?.isConnected) return { position, target: position, max }
    const style = ownerWindow(viewport).getComputedStyle(viewport)
    const paddingStart = px(style.scrollPaddingTop)
    const area = viewport.getBoundingClientRect().top + viewport.clientTop + paddingStart
    const rect = element.getBoundingClientRect()
    return {
      position,
      max,
      target: getFollowElementTarget({
        position,
        max,
        viewport: viewport.clientHeight - paddingStart - px(style.scrollPaddingBottom),
        start: rect.top - area,
        end: rect.bottom - area,
        align,
      }),
    }
  }

  /** How far the scroller is from its target now, in px; `0` without a scroller. */
  getDistance() {
    const reading = this.measure()
    return reading ? getFollowDistance(reading, this.kind) : 0
  }

  private get kind() {
    return this.getParams().target === 'end' ? 'end' : 'element'
  }

  /** Whether the reader has scrolled back since the last reading, with no event for it yet. */
  hasUnreadMove() {
    const reading = this.state && this.measure()
    if (!reading || !this.state) return false
    return (
      reading.position < this.state.position && isFollowReaderMove(this.state, reading, this.kind)
    )
  }

  /** Takes the position as it is, as the component's own: nobody scrolled. */
  rest() {
    const reading = this.measure()
    this.state = reading && settleFollow(reading, this.state?.away)
    if (reading) this.getParams().onRead?.(reading, undefined)
  }

  /**
   * After the component moved the position by `grown`, as much as the content before it grew: what
   * is left of the move since the last reading is the reader's.
   */
  readMoved(grown: number) {
    if (this.state) {
      const { position, target, max, away } = this.state
      this.state = settleFollow(
        { position: position + grown, target: target + grown, max: max + grown },
        away,
      )
    }
    this.read()
  }

  /** Reads the position after a scroll or a size change, and reports a release or a return. */
  read(event?: Event) {
    const reading = this.measure()
    if (!reading) {
      // A hidden scroller loses its position: the next reading starts over.
      this.state = null
      return
    }
    if (!this.state) {
      this.rest()
      return
    }
    const params = this.getParams()
    const step = reduceFollow(this.state, reading, {
      following: params.isFollowing(),
      kind: this.kind,
      threshold: params.threshold,
      reattach: params.reattach,
    })
    this.state = step.state
    params.onRead?.(reading, event)
    if (step.change !== null) {
      params.onFollowingChange(step.change, event)
      this.sync()
    }
  }

  // -------------------------------------------------------------------------------------------
  // Writing

  private write(behavior: 'auto' | 'instant') {
    const { viewport } = this
    const reading = this.measure()
    if (!viewport || !reading) return
    if (Math.abs(reading.target - reading.position) >= 1) {
      const params = this.getParams()
      const writer = params.target === 'end' ? params.getWriter?.() : null
      if (writer) writer.write()
      else if (behavior === 'instant') scrollToInstantly(viewport, reading.target)
      else if (typeof viewport.scrollTo === 'function') viewport.scrollTo({ top: reading.target })
      else viewport.scrollTop = reading.target
    }
    this.rest()
  }

  /** After a size change, or a change of the target: reads, then writes while following. */
  update() {
    if (!this.viewport) return
    this.read()
    const params = this.getParams()
    if (!params.isFollowing()) params.onReleasedUpdate?.()
    else if (!this.held) this.write('instant')
  }

  /**
   * After `isFollowing()` may have changed. Following again goes to the target with the scroller's
   * own `scroll-behavior`.
   */
  sync() {
    const following = this.getParams().isFollowing()
    if (following === this.wasFollowing) return
    this.wasFollowing = following
    this.syncScrollAnchoring()
    if (following) this.jump()
  }

  /** Goes to the target now, with the scroller's own `scroll-behavior`, ending every pause. */
  jump() {
    this.pressTimeout.clear()
    this.pressed = null
    if (this.state) this.state = { ...this.state, away: 0 }
    this.write('auto')
  }

  /**
   * Browsers that anchor the scroll move the position when a line above goes, which leaves the end
   * with no size change to tell. While the end is kept there is nothing to anchor.
   */
  syncScrollAnchoring() {
    const { viewport } = this
    if (!viewport) return
    const params = this.getParams()
    const keepsEnd = params.target === 'end' && params.isFollowing() && !params.getWriter?.()
    if (keepsEnd || this.anchoringSuspended) {
      if (this.ownAnchor === null) {
        this.ownAnchor = {
          value: viewport.style.getPropertyValue('overflow-anchor'),
          priority: viewport.style.getPropertyPriority('overflow-anchor'),
        }
        viewport.style.setProperty('overflow-anchor', 'none')
      }
    } else {
      this.restoreScrollAnchoring()
    }
  }

  /** Keeps the browser from anchoring a change in progress, until it is laid out and corrected. */
  suspendScrollAnchoring(suspended: boolean) {
    if (this.anchoringSuspended === suspended) return
    this.anchoringSuspended = suspended
    this.syncScrollAnchoring()
  }

  private restoreScrollAnchoring() {
    if (this.ownAnchor === null) return
    const { value, priority } = this.ownAnchor
    if (value) this.viewport?.style.setProperty('overflow-anchor', value, priority)
    else this.viewport?.style.removeProperty('overflow-anchor')
    this.ownAnchor = null
  }

  // -------------------------------------------------------------------------------------------
  // Pauses

  /** Holds the writes until the returned function is called, which catches up. */
  hold() {
    this.holds += 1
    let holding = true
    return () => {
      if (!holding) return
      holding = false
      this.holds = Math.max(0, this.holds - 1)
      if (!this.held) this.update()
    }
  }

  /**
   * Pauses the writes after a press on `element`, so what the press opens does not scroll the
   * element away. When the pause ends the target is caught up with only if `element` stays in view;
   * the next change follows as usual.
   */
  pause(element: Element | null = null, duration = FOLLOW_PRESS_PAUSE) {
    this.pressed = element
    this.pressTimeout.start(duration, () => {
      const { pressed, viewport } = this
      this.pressed = null
      const reading = this.measure()
      if (!viewport || !reading || !this.getParams().isFollowing() || this.held) return
      if (pressed?.isConnected && !contains(pressed, this.content ?? viewport)) {
        const top = viewport.getBoundingClientRect().top + viewport.clientTop
        const shift = reading.target - reading.position
        const rect = pressed.getBoundingClientRect()
        // One whose start is above the edge already stays in view as long as its end does.
        const edge = rect.top < top ? rect.bottom : rect.top
        if (edge >= top && edge - shift < top) return
      }
      this.update()
    })
  }

  private onPointerDown(event: PointerEvent) {
    if (this.releasePointer || !this.viewport || isOnScrollbar(this.viewport, event)) return
    const doc = ownerDocument(this.viewport)
    const win = ownerWindow(this.viewport)
    if (this.pointerTimeout.isStarted()) {
      this.pointerTimeout.clear()
      this.releaseHold?.()
    }
    const release = this.hold()
    this.releaseHold = release
    const stops: (() => void)[] = []
    const stop = () => {
      for (const each of stops) each()
      this.releasePointer = null
    }
    const end = (last: Event) => {
      const { type, pointerId, buttons } = last as PointerEvent
      if (type.startsWith('pointer') && pointerId !== event.pointerId) return
      if (type === 'pointermove' && buttons !== 0) return
      stop()
      // The click follows the pointer's end in the same task, and pauses for what it opens.
      this.pointerTimeout.start(0, release)
    }
    // A press can end with no `pointerup` here: over a native menu, or outside the window.
    for (const type of ['pointerup', 'pointercancel', 'contextmenu', 'pointermove'] as const) {
      stops.push(addEventListener(doc, type, end, { capture: true }))
    }
    stops.push(addEventListener(win, 'blur', end))
    this.releasePointer = stop
  }
}
