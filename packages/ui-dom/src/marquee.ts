import {
  MARQUEE_ANIMATION_NAME,
  REASONS,
  createMarqueePlayingChangeDetails,
  getMarqueeLabels,
  getMarqueePlayControlName,
  getInitialMarqueePlaybackState,
  getMarqueeCopyCount,
  getMarqueeDuration,
  getMarqueeIterationCount,
  getMarqueeMotionStatus,
  getMarqueeRevealTime,
  getMarqueeTimeAfterDuration,
  getMarqueeTimeAfterReverse,
  getMarqueeTotalDuration,
  getMarqueeTranslate,
  isMarqueeLoopCountValid,
  isMarqueeOverflowing,
  isMarqueePlayControlNamed,
  isMarqueeSpeedValid,
  isMarqueeViewportSizedByContent,
  reduceMarqueePlayback,
  resolveMarqueeLoopCount,
} from '@hamur/ui-core'
import type {
  MarqueeLabels,
  MarqueeOrientation,
  MarqueePlaybackEvent,
  MarqueePlaybackState,
  MarqueePlayingChangeEventDetails,
  MarqueeRootActions,
  MarqueeState,
  Props,
  TextDirection,
} from '@hamur/ui-core'
import { definePrimitive, defineOptions, opt, pressable } from '@hamur/ui-core/primitive/index'
import type { Context, ResolvedOptions } from '@hamur/ui-core/primitive/index'
import { styleToString } from '@hamur/ui-core/props'
import { ownerDocument, ownerWindow } from '@hamur/ui-utils/owner'
import { contains, getTarget } from '@hamur/ui-utils/shadowDom'
import { warn } from '@hamur/ui-utils/warn'
import { observeTriggerText } from './clipboard'
import { createMediaQuerySource } from './media-query'
import { matchesFocusVisible } from './popups/element'
import { Timeout } from './popups/timeout'
import type { PartTree } from '@hamur/ui-core/primitive/index'

const REDUCED_MOTION_QUERY = '(prefers-reduced-motion: reduce)'
const FOCUSABLE_ATTRIBUTES = ['tabindex', 'href', 'contenteditable', 'type', 'controls']
const FOCUSABLE_SELECTOR =
  'a[href],area[href],button,input:not([type="hidden"]),select,textarea,summary,details,' +
  'iframe,object,embed,audio[controls],video[controls],[tabindex],' +
  '[contenteditable]:not([contenteditable="false"])'
const DOCUMENT_POSITION_PRECEDING = 2
const NO_CONTROL_LIMIT_SECONDS = 5
const UNMEASURED = { measured: false, copies: 0, duration: 0, gap: 0, overflowing: false }

export interface MarqueeControllerParams {
  playing: boolean
  controlled: boolean
  orientation: MarqueeOrientation
  reverse: boolean
  speed: number
  loopCount: number
  overflowOnly: boolean
  direction: TextDirection
  setPlaying(playing: boolean, eventDetails: MarqueePlayingChangeEventDetails | null): void
  onLoopComplete(count: number): void
  onComplete(): void
}

export interface MarqueeSnapshot {
  version: number
  measured: boolean
  copies: number
  duration: number
  gap: number
  overflowing: boolean
  reducedMotion: boolean
  state: MarqueePlaybackState
}

interface BoxSize {
  inline: number
  block: number
}

interface AppliedMotion {
  animation: Animation
  duration: number
  reverse: boolean
  orientation: MarqueeOrientation
  direction: TextDirection
}

function getMarqueeAnimation(element: Element | undefined): Animation | undefined {
  if (!element || typeof element.getAnimations !== 'function') {
    return undefined
  }
  return element
    .getAnimations()
    .find(
      (animation) =>
        (animation as Animation & { animationName?: string }).animationName ===
        MARQUEE_ANIMATION_NAME,
    )
}

function readCurrentTime(animation: Animation) {
  const time = animation.currentTime
  return typeof time === 'number' ? time : Number(time ?? 0)
}

function readGap(viewport: HTMLElement, orientation: MarqueeOrientation) {
  const styles = ownerWindow(viewport).getComputedStyle(viewport)
  const value = orientation === 'vertical' ? styles.rowGap : styles.columnGap
  const gap = parseFloat(value)
  return Number.isFinite(gap) ? gap : 0
}

export class MarqueeController {
  readonly actions: MarqueeRootActions

  private snapshot: MarqueeSnapshot
  private readonly listeners = new Set<() => void>()
  private playback: MarqueePlaybackState
  private pendingPlaying: boolean | null = null
  private lastPlaying: boolean
  private root: HTMLElement | null = null
  private viewport: HTMLElement | null = null
  private readonly contents = new Map<number, HTMLElement>()
  private readonly playControls = new Set<HTMLElement>()
  private readonly sizes = new Map<Element, BoxSize>()
  private resizeObserver: ResizeObserver | null = null
  private mutationObserver: MutationObserver | null = null
  private observedViewport: Element | null = null
  private observedContent: Element | null = null
  private unsubscribeMedia: (() => void) | null = null
  private readonly warningTimeout = new Timeout()
  private ticked = false
  private mounted = false
  private doc: Document | null = null
  private pointerPressing = false
  private loops = 0
  private applied: AppliedMotion | null = null
  private aligned = new WeakSet<Animation>()
  private readonly managedTabIndex = new Map<Element, string | null>()
  private readonly warned = new Set<string>()
  private measurement = UNMEASURED
  private reducedMotion = false
  private reducedMotionApplied = false

  constructor(private readonly getParams: () => MarqueeControllerParams) {
    const { playing } = getParams()
    this.playback = getInitialMarqueePlaybackState(playing)
    this.lastPlaying = playing
    this.snapshot = {
      version: 0,
      measured: false,
      copies: 0,
      duration: 0,
      gap: 0,
      overflowing: false,
      reducedMotion: false,
      state: this.playback,
    }
    this.actions = {
      play: () => this.dispatch({ type: 'play' }),
      pause: () => this.dispatch({ type: 'pause' }),
      restart: () => this.dispatch({ type: 'restart' }),
    }
  }

  subscribe = (listener: () => void) => {
    this.listeners.add(listener)
    return () => {
      this.listeners.delete(listener)
    }
  }

  getSnapshot = (): MarqueeSnapshot => this.snapshot

  mount(root: HTMLElement | null) {
    this.root = root
    this.mounted = true
    if (root) {
      root.addEventListener('pointerenter', this.handlePointerEnter)
      root.addEventListener('pointerleave', this.handlePointerLeave)
      root.addEventListener('pointerdown', this.handlePointerDown)
      root.addEventListener('focusin', this.handleFocusIn)
      root.addEventListener('animationiteration', this.handleAnimationIteration)
      root.addEventListener('animationend', this.handleAnimationEnd)
      this.doc = ownerDocument(root)
      this.listenToMedia(ownerWindow(root))
    }
    this.observe()
    this.checkContent()
    this.warningTimeout.start(0, () => {
      this.ticked = true
      this.checkPlayControl()
      this.checkPlayControlOrder()
      this.checkVerticalSize()
    })
  }

  setViewport(element: HTMLElement | null) {
    this.viewport = element
    if (this.mounted) {
      this.observe()
    }
  }

  setContent(index: number, element: HTMLElement | null) {
    if (element) {
      this.contents.set(index, element)
    } else if (this.contents.has(index)) {
      this.contents.delete(index)
    }
    if (index === 0 && this.mounted) {
      this.observe()
    }
  }

  registerPlayControl(element: HTMLElement) {
    this.playControls.add(element)
    if (this.ticked) {
      this.checkPlayControlOrder()
    }
    return () => {
      this.playControls.delete(element)
    }
  }

  sync() {
    const params = this.getParams()
    if (params.playing !== this.lastPlaying) {
      const expected = this.pendingPlaying === params.playing
      this.lastPlaying = params.playing
      if (expected) {
        this.playback = { ...this.playback, playing: params.playing }
      } else {
        const result = reduceMarqueePlayback(this.playback, {
          type: 'sync',
          playing: params.playing,
        })
        this.playback = result.state
        if (result.restart) {
          this.seekAll(0)
        }
      }
    }
    this.pendingPlaying = null
    if (this.playback.playing !== params.playing) {
      this.playback = { ...this.playback, playing: params.playing }
    }
    this.measure()
    this.publish()
    if (this.mounted) {
      this.applyMotion()
      this.updateCopiesFocus()
      this.checkContent()
    }
  }

  press(event?: Event, trigger?: Element | null) {
    if (this.isPlayControlDisabled()) {
      return
    }
    this.dispatch({ type: 'control-press' }, event, trigger ?? undefined)
  }

  isPlayControlDisabled(snapshot: MarqueeSnapshot = this.snapshot) {
    return this.getParams().overflowOnly && !snapshot.overflowing
  }

  dispose() {
    this.mounted = false
    const root = this.root
    if (root) {
      root.removeEventListener('pointerenter', this.handlePointerEnter)
      root.removeEventListener('pointerleave', this.handlePointerLeave)
      root.removeEventListener('pointerdown', this.handlePointerDown)
      root.removeEventListener('focusin', this.handleFocusIn)
      root.removeEventListener('animationiteration', this.handleAnimationIteration)
      root.removeEventListener('animationend', this.handleAnimationEnd)
    }
    this.endPress()
    this.resizeObserver?.disconnect()
    this.resizeObserver = null
    this.observedViewport = null
    this.observedContent = null
    this.mutationObserver?.disconnect()
    this.mutationObserver = null
    this.unsubscribeMedia?.()
    this.unsubscribeMedia = null
    this.warningTimeout.clear()
    this.ticked = false
    this.applied = null
    this.doc = null
  }

  private get playing() {
    const params = this.getParams()
    return params.controlled ? params.playing : (this.pendingPlaying ?? params.playing)
  }

  private dispatch(event: MarqueePlaybackEvent, nativeEvent?: Event, trigger?: Element) {
    const params = this.getParams()
    const previous = { ...this.playback, playing: this.playing }
    const result = reduceMarqueePlayback(previous, event)
    let next = result.state
    let restart = result.restart
    if (result.change) {
      const details = createMarqueePlayingChangeDetails(result.change.reason, {
        event: nativeEvent,
        trigger,
      })
      this.pendingPlaying = result.change.playing
      this.playback = next
      const silent = event.type === 'reduced-motion-initial' && !params.controlled
      params.setPlaying(result.change.playing, silent ? null : details)
      if (details.isCanceled) {
        this.pendingPlaying = null
        next = {
          ...next,
          playing: previous.playing,
          userStarted: previous.userStarted,
          completed: previous.completed,
        }
        restart = false
      } else {
        next = { ...next, playing: this.playback.playing }
      }
    }
    this.playback = next
    if (restart) {
      this.seekAll(0)
    }
    this.publish()
  }

  private publish() {
    const next = this.compute()
    const previous = this.snapshot
    if (
      previous.measured === next.measured &&
      previous.copies === next.copies &&
      previous.duration === next.duration &&
      previous.gap === next.gap &&
      previous.overflowing === next.overflowing &&
      previous.reducedMotion === next.reducedMotion &&
      sameState(previous.state, next.state)
    ) {
      return
    }
    this.snapshot = { ...next, version: previous.version + 1 }
    this.listeners.forEach((listener) => listener())
  }

  private compute(): Omit<MarqueeSnapshot, 'version'> {
    return { ...this.measurement, reducedMotion: this.reducedMotion, state: this.playback }
  }

  private measure() {
    const params = this.getParams()
    const viewport = this.viewport
    const content = this.contents.get(0)
    const viewportBox = viewport ? this.sizes.get(viewport) : undefined
    const contentBox = content ? this.sizes.get(content) : undefined
    if (!viewport || !viewportBox || !contentBox) {
      this.measurement = UNMEASURED
      return
    }
    const vertical = params.orientation === 'vertical'
    const viewportSize = vertical ? viewportBox.block : viewportBox.inline
    const contentSize = vertical ? contentBox.block : contentBox.inline
    if (viewportSize <= 0 || contentSize <= 0) {
      this.measurement = UNMEASURED
      return
    }
    const gap = readGap(viewport, params.orientation)
    const sizedByContent =
      vertical &&
      isMarqueeViewportSizedByContent({
        viewportSize,
        contentSize,
        gap,
        copies: this.measurement.copies,
      })
    const { count, capped } = sizedByContent
      ? { count: this.measurement.copies, capped: false }
      : getMarqueeCopyCount({ viewportSize, contentSize, gap, overflowOnly: params.overflowOnly })
    this.measurement = {
      measured: true,
      copies: count,
      duration: getMarqueeDuration(contentSize + gap, params.speed),
      gap,
      overflowing: isMarqueeOverflowing({ viewportSize, contentSize }),
    }
    if (capped) {
      this.warnOnce('cap', CAP_WARNING)
    }
    if (this.ticked) {
      this.checkPlayControl()
    }
  }

  private observe() {
    const viewport = this.viewport
    const content = this.contents.get(0) ?? null
    if (viewport === this.observedViewport && content === this.observedContent) {
      return
    }
    const win = ownerWindow(viewport ?? content ?? this.root)
    if (!this.resizeObserver && typeof win.ResizeObserver === 'function') {
      this.resizeObserver = new win.ResizeObserver(this.handleResize)
    }
    if (this.resizeObserver) {
      this.resizeObserver.disconnect()
      this.sizes.clear()
      if (viewport) {
        this.resizeObserver.observe(viewport)
      }
      if (content) {
        this.resizeObserver.observe(content)
      }
    }
    if (viewport !== this.observedViewport) {
      this.mutationObserver?.disconnect()
      this.mutationObserver = null
      if (viewport && typeof win.MutationObserver === 'function') {
        this.mutationObserver = new win.MutationObserver(this.handleMutation)
        this.mutationObserver.observe(viewport, {
          childList: true,
          subtree: true,
          attributes: true,
          attributeFilter: FOCUSABLE_ATTRIBUTES,
        })
      }
    }
    this.observedViewport = viewport
    this.observedContent = content
  }

  private handleResize = (entries: ResizeObserverEntry[]) => {
    for (const entry of entries) {
      const box = entry.borderBoxSize?.[0]
      const element = entry.target as HTMLElement
      this.sizes.set(
        entry.target,
        box
          ? { inline: box.inlineSize, block: box.blockSize }
          : { inline: element.offsetWidth, block: element.offsetHeight },
      )
    }
    if (!this.mounted) {
      return
    }
    this.measure()
    this.publish()
  }

  private handleMutation = () => {
    if (this.mounted) {
      this.updateCopiesFocus()
    }
  }

  private listenToMedia(win: Window) {
    this.unsubscribeMedia?.()
    const source = createMediaQuerySource(REDUCED_MOTION_QUERY, {
      matchMedia: typeof win.matchMedia === 'function' ? win.matchMedia.bind(win) : undefined,
    })
    this.reducedMotion = source.getSnapshot()
    this.unsubscribeMedia = source.subscribe(() => {
      const reduce = source.getSnapshot()
      if (reduce === this.reducedMotion) {
        return
      }
      this.reducedMotion = reduce
      if (reduce) {
        this.dispatch({ type: 'reduced-motion-change' })
      } else {
        this.publish()
      }
    })
    if (this.reducedMotion && !this.reducedMotionApplied) {
      this.reducedMotionApplied = true
      this.dispatch({ type: 'reduced-motion-initial' })
    } else {
      this.publish()
    }
  }

  private contentAnimations() {
    const animations: Animation[] = []
    this.contents.forEach((element) => {
      const animation = getMarqueeAnimation(element)
      if (animation) {
        animations.push(animation)
      }
    })
    return animations
  }

  private seekAll(time: number) {
    this.contents.forEach((element) => {
      const animation = getMarqueeAnimation(element)
      if (animation) {
        animation.currentTime = time
        this.aligned.add(animation)
      } else if (time === 0 && element.style.animationName === MARQUEE_ANIMATION_NAME) {
        element.style.animationName = 'none'
        void ownerWindow(element).getComputedStyle(element).animationName
        element.style.animationName = MARQUEE_ANIMATION_NAME
      }
    })
    if (time === 0) {
      this.loops = 0
    }
  }

  private applyMotion() {
    const params = this.getParams()
    const original = getMarqueeAnimation(this.contents.get(0))
    if (!original) {
      this.applied = null
      return
    }
    const duration = this.snapshot.duration * 1000
    const next: AppliedMotion = {
      animation: original,
      duration,
      reverse: params.reverse,
      orientation: params.orientation,
      direction: params.direction,
    }
    const last = this.applied
    this.applied = next
    if (!last || last.animation !== original) {
      this.alignCopies(readCurrentTime(original), false)
      return
    }
    if (last.orientation !== next.orientation || last.direction !== next.direction) {
      this.seekAll(0)
      return
    }
    let time = readCurrentTime(original)
    const seek = last.duration !== duration || last.reverse !== next.reverse
    if (last.duration !== duration) {
      time = getMarqueeTimeAfterDuration(time, last.duration, duration)
    }
    if (last.reverse !== next.reverse) {
      time = getMarqueeTimeAfterReverse(time, duration)
    }
    this.alignCopies(time, seek)
  }

  private alignCopies(time: number, all: boolean) {
    const original = getMarqueeAnimation(this.contents.get(0))
    const startTime =
      !all && original && original.playState === 'running' && !original.pending
        ? original.startTime
        : null
    for (const animation of this.contentAnimations()) {
      if (all || !this.aligned.has(animation)) {
        if (startTime !== null && animation !== original) {
          // A copy that has not started yet would take the time at its first frame, a frame late.
          animation.startTime = startTime
        } else {
          animation.currentTime = time
        }
        this.aligned.add(animation)
      }
    }
  }

  private isInCopy(element: Element) {
    for (const [index, content] of this.contents) {
      if (index > 0 && contains(content, element)) {
        return true
      }
    }
    return false
  }

  private updateCopiesFocus() {
    this.contents.forEach((content, index) => {
      if (index === 0) {
        return
      }
      for (const element of content.querySelectorAll(FOCUSABLE_SELECTOR)) {
        const tabIndex = element.getAttribute('tabindex')
        if (tabIndex === '-1') {
          continue
        }
        if (!this.managedTabIndex.has(element)) {
          this.managedTabIndex.set(element, tabIndex)
        }
        element.setAttribute('tabindex', '-1')
      }
    })
    this.managedTabIndex.forEach((value, element) => {
      if (this.isInCopy(element)) {
        return
      }
      this.managedTabIndex.delete(element)
      if (value === null) {
        element.removeAttribute('tabindex')
      } else {
        element.setAttribute('tabindex', value)
      }
    })
  }

  private handlePointerEnter = (event: PointerEvent) => {
    if (event.pointerType !== 'touch') {
      this.dispatch({ type: 'hover-start' }, event)
    }
  }

  private handlePointerLeave = (event: PointerEvent) => {
    if (event.pointerType !== 'touch') {
      this.dispatch({ type: 'hover-end' }, event)
    }
  }

  private handlePointerDown = (event: PointerEvent) => {
    const doc = this.doc ?? ownerDocument(event.currentTarget as Element)
    this.endPress()
    this.pointerPressing = true
    doc.addEventListener('pointerup', this.handlePointerUp, true)
    doc.addEventListener('pointercancel', this.handlePointerUp, true)
    if (event.pointerType === 'touch') {
      this.dispatch({ type: 'press-start' }, event)
    }
  }

  private handlePointerUp = (event: PointerEvent) => {
    const pressed = this.playback.pressed
    this.endPress()
    if (pressed) {
      this.dispatch({ type: 'press-end' }, event)
    }
  }

  private endPress() {
    this.pointerPressing = false
    const doc = this.doc
    if (doc) {
      doc.removeEventListener('pointerup', this.handlePointerUp, true)
      doc.removeEventListener('pointercancel', this.handlePointerUp, true)
    }
  }

  private handleFocusIn = (event: FocusEvent) => {
    if (this.pointerPressing) {
      return
    }
    const target = getTarget(event) as Element | null
    if (!target) {
      return
    }
    if (matchesFocusVisible(target)) {
      this.dispatch({ type: 'focus-visible-in' }, event)
    }
    const original = this.contents.get(0)
    if (original && contains(original, target)) {
      this.reveal(target)
    }
  }

  private reveal(target: Element) {
    const viewport = this.viewport
    const original = getMarqueeAnimation(this.contents.get(0))
    if (!viewport || !original || !this.snapshot.measured) {
      return
    }
    const params = this.getParams()
    const vertical = params.orientation === 'vertical'
    const box = target.getBoundingClientRect()
    const frame = viewport.getBoundingClientRect()
    const content = this.contents.get(0)!
    const contentBox = this.sizes.get(content)
    const contentSize = contentBox ? (vertical ? contentBox.block : contentBox.inline) : 0
    const time = getMarqueeRevealTime({
      currentTime: readCurrentTime(original),
      itemStart: vertical ? box.top - frame.top : box.left - frame.left,
      itemEnd: vertical ? box.bottom - frame.top : box.right - frame.left,
      viewportSize: vertical ? frame.height : frame.width,
      pitch: contentSize + this.snapshot.gap,
      duration: this.snapshot.duration * 1000,
      direction: vertical ? 'ltr' : params.direction,
      reverse: params.reverse,
    })
    if (time !== null) {
      this.alignCopies(time, true)
    }
  }

  private handleAnimationIteration = (event: AnimationEvent) => {
    if (!this.isOriginalAnimation(event)) {
      return
    }
    this.loops += 1
    this.getParams().onLoopComplete(this.loops)
  }

  private handleAnimationEnd = (event: AnimationEvent) => {
    if (!this.isOriginalAnimation(event)) {
      return
    }
    this.loops += 1
    const params = this.getParams()
    params.onLoopComplete(this.loops)
    this.dispatch({ type: 'complete' }, event)
    params.onComplete()
  }

  private isOriginalAnimation(event: AnimationEvent) {
    return (
      event.animationName === MARQUEE_ANIMATION_NAME &&
      getTarget(event) === this.contents.get(0) &&
      this.mounted
    )
  }

  private warnOnce(key: string, message: string) {
    if (process.env.NODE_ENV === 'production' || this.warned.has(key)) {
      return
    }
    this.warned.add(key)
    warn(message)
  }

  private checkProps() {
    const { speed, loopCount } = this.getParams()
    if (!isMarqueeSpeedValid(speed)) {
      this.warnOnce('speed', SPEED_WARNING)
    }
    if (!isMarqueeLoopCountValid(loopCount)) {
      this.warnOnce('loopCount', LOOP_COUNT_WARNING)
    }
  }

  private checkPlayControl() {
    const params = this.getParams()
    if (params.controlled || this.playControls.size > 0) {
      return
    }
    const total = getMarqueeTotalDuration(params.loopCount, this.measurement.duration)
    if (total > NO_CONTROL_LIMIT_SECONDS) {
      this.warnOnce('control', NO_CONTROL_WARNING)
    }
  }

  private checkPlayControlOrder() {
    const viewport = this.viewport
    if (!viewport) {
      return
    }
    for (const control of this.playControls) {
      if (control.compareDocumentPosition(viewport) & DOCUMENT_POSITION_PRECEDING) {
        this.warnOnce('order', ORDER_WARNING)
        return
      }
    }
  }

  private checkVerticalSize() {
    const viewport = this.viewport
    const content = this.contents.get(0)
    if (this.getParams().orientation !== 'vertical' || !viewport || !content) {
      return
    }
    const viewportBox = viewport.getBoundingClientRect()
    const sizeless =
      viewportBox.width > 0
        ? Math.abs(viewportBox.height - content.getBoundingClientRect().height) < 0.5
        : !hasDeclaredBlockSize(viewport)
    if (sizeless) {
      this.warnOnce('vertical', VERTICAL_WARNING)
    }
  }

  private checkContent() {
    this.checkProps()
    const content = this.contents.get(0)
    if (content && (content.id || content.querySelector('[id]'))) {
      this.warnOnce('id', ID_WARNING)
    }
  }
}

function hasDeclaredBlockSize(element: HTMLElement) {
  const styles = ownerWindow(element).getComputedStyle(element)
  return [styles.height, styles.blockSize, styles.maxHeight, styles.maxBlockSize].some(
    (value) => value !== '' && value !== 'auto' && value !== 'none',
  )
}

function sameState(a: MarqueePlaybackState, b: MarqueePlaybackState) {
  return (
    a.playing === b.playing &&
    a.hovered === b.hovered &&
    a.pressed === b.pressed &&
    a.userStarted === b.userStarted &&
    a.completed === b.completed
  )
}

function canMarqueeMove(snapshot: MarqueeSnapshot, overflowOnly: boolean, loopCount: number) {
  return (!overflowOnly || snapshot.overflowing) && resolveMarqueeLoopCount(loopCount) > 0
}

export function getMarqueeState(
  snapshot: MarqueeSnapshot,
  options: { playing: boolean; orientation: MarqueeOrientation; reverse: boolean },
): MarqueeState {
  const { paused } = getMarqueeMotionStatus(
    { ...snapshot.state, playing: options.playing },
    snapshot.measured,
    true,
  )
  return {
    playing: options.playing,
    paused,
    orientation: options.orientation,
    reverse: options.reverse,
    overflowing: snapshot.overflowing,
    completed: snapshot.state.completed,
    reducedMotion: snapshot.reducedMotion,
  }
}

export function getMarqueeRootProps(): Props {
  return { role: 'marquee', 'aria-live': 'off' }
}

export function getMarqueeViewportProps(
  snapshot: MarqueeSnapshot,
  options: { orientation: MarqueeOrientation; direction: TextDirection },
): Props {
  const vertical = options.orientation === 'vertical'
  return {
    style: {
      display: 'flex',
      flexDirection: vertical ? 'column' : 'row',
      overflowX: vertical ? 'visible' : 'clip',
      overflowY: vertical ? 'clip' : 'visible',
      [vertical ? 'minBlockSize' : 'minInlineSize']: 0,
      '--marquee-duration': `${snapshot.duration}s`,
      '--marquee-gap': `${snapshot.gap}px`,
      '--marquee-translate': getMarqueeTranslate(options.orientation, options.direction),
    },
  }
}

export function getMarqueeContentProps(
  snapshot: MarqueeSnapshot,
  options: {
    index: number
    playing: boolean
    orientation: MarqueeOrientation
    reverse: boolean
    loopCount: number
    overflowOnly: boolean
  },
): Props {
  const canMove = canMarqueeMove(snapshot, options.overflowOnly, options.loopCount)
  const { moving } = getMarqueeMotionStatus(
    { ...snapshot.state, playing: options.playing },
    snapshot.measured,
    canMove,
  )
  const copy = options.index > 0
  return {
    'aria-hidden': copy ? 'true' : undefined,
    'data-copy': copy ? '' : undefined,
    'data-index': String(options.index),
    style: {
      flex: 'none',
      [options.orientation === 'vertical' ? 'minBlockSize' : 'minInlineSize']: 'max-content',
      backfaceVisibility: 'hidden',
      animationName: snapshot.measured && canMove ? MARQUEE_ANIMATION_NAME : 'none',
      animationDuration: 'var(--marquee-duration)',
      animationTimingFunction: 'linear',
      animationIterationCount: getMarqueeIterationCount(options.loopCount),
      animationDirection: options.reverse ? 'reverse' : 'normal',
      animationFillMode: 'none',
      animationPlayState: moving ? 'running' : 'paused',
    },
  }
}

export function warnMarqueePartOutsideRoot(part: string) {
  if (process.env.NODE_ENV === 'production') {
    return
  }
  warn(
    `<Marquee.${part}> must be placed within <Marquee.Root>. ` +
      'It reads the motion and the measurements of its Root, so outside one it does nothing.',
  )
}

export function warnMarqueeContentOutsideViewport() {
  if (process.env.NODE_ENV === 'production') {
    return
  }
  warn(
    '<Marquee.Content> must be placed within <Marquee.Viewport>. ' +
      'The Viewport clips and measures the moving content, so outside one it is never copied ' +
      'or moved.',
  )
}

const NO_CONTROL_WARNING =
  'Marquee: the content moves for more than five seconds but no Marquee.PlayControl is ' +
  'rendered, so users cannot stop it (WCAG 2.2.2 Pause, Stop, Hide). Render a ' +
  'Marquee.PlayControl inside Marquee.Root, or control `playing` from a setting of the page.'

const ORDER_WARNING =
  'Marquee: the PlayControl follows the Viewport, so keyboard and screen reader users reach the ' +
  'moving content before the control that stops it. Place Marquee.PlayControl before ' +
  'Marquee.Viewport.'

const VERTICAL_WARNING =
  'Marquee: a vertical Viewport has no block size of its own, so it is as tall as its content ' +
  'and nothing scrolls into view. Give Marquee.Viewport a height or block-size.'

const SPEED_WARNING =
  'Marquee: `speed` must be a positive finite number of CSS pixels per second, so 50 is used ' +
  'instead. Pass a value such as 50.'

const LOOP_COUNT_WARNING =
  'Marquee: `loopCount` must be 0, a positive number or `Infinity`, so `Infinity` is used ' +
  'instead. Pass the number of passes, or `Infinity` to loop forever.'

const CAP_WARNING =
  'Marquee: the content is so small next to the Viewport that more than 50 copies would be ' +
  'needed, so only 50 are drawn and the strip may show a gap. Give Marquee.Content a larger ' +
  'size or the Viewport a smaller one.'

const ID_WARNING =
  'Marquee: the content holds an `id`, which every copy repeats, so the page has duplicate ids ' +
  '(references still resolve to the original). Move the `id` outside Marquee.Content, or drop it.'
/** What the renderer gives the Root: the text direction. */
export interface MarqueeRenderer {
  rtl: boolean
}

const marqueeOptions = /* @__PURE__ */ defineOptions({
  playing: /* @__PURE__ */ opt.boolean({
    controlled: true,
    default: true,
    reasons: [
      REASONS.triggerPress,
      REASONS.focusIn,
      REASONS.initial,
      REASONS.reducedMotion,
      REASONS.complete,
      REASONS.imperativeAction,
    ],
    doc: 'Whether the motion is on. To render an uncontrolled marquee, use `defaultPlaying` instead.',
  }),
  orientation: /* @__PURE__ */ opt.enum(['horizontal', 'vertical'] as const, {
    default: 'horizontal',
    doc: 'The motion axis.',
  }),
  reverse: /* @__PURE__ */ opt.boolean({
    default: false,
    doc: 'Whether the content moves toward the inline end (or the block end) instead of the start.',
  }),
  speed: /* @__PURE__ */ opt.number({
    default: 50,
    doc: 'The speed of the motion, in CSS pixels per second.',
  }),
  loopCount: /* @__PURE__ */ opt.number({
    default: Infinity,
    doc: 'The passes before the motion ends; `Infinity` loops forever and `0` stays still.',
  }),
  onLoopComplete: /* @__PURE__ */ opt.callback<(count: number) => void>({
    doc: 'Event handler called after each pass, with the number of passes run.',
  }),
  onComplete: /* @__PURE__ */ opt.callback<() => void>({
    doc: 'Event handler called once when a finite `loopCount` has run.',
  }),
  overflowOnly: /* @__PURE__ */ opt.boolean({
    default: false,
    doc: 'Whether the content moves only while it does not fit in the Viewport.',
  }),
  labels: /* @__PURE__ */ opt.value<Partial<MarqueeLabels>>({
    doc: "The PlayControl's names, in English by default.",
  }),
  actionsRef: /* @__PURE__ */ opt.value<{ current: MarqueeRootActions | null }>({
    doc: 'A ref to imperative actions: `play()`, `pause()` and `restart()`.',
  }),
  renderer: /* @__PURE__ */ opt.value<MarqueeRenderer>(),
  /** The instance of parts rendered outside a Root: no state, and they warn. */
  outside: /* @__PURE__ */ opt.boolean({ internal: true }),
})

type MarqueeFlags = ResolvedOptions<typeof marqueeOptions>

export interface MarqueeView {
  readonly playing: boolean
  /** The controller's snapshot once the Root is bound; `null` before. */
  readonly snapshot: MarqueeSnapshot | null
  /** The PlayControl's rendered text once bound; `null` before, when its `text` prop counts. */
  readonly controlText: string | null
}

const directionOf = (options: MarqueeFlags): TextDirection =>
  options.renderer?.rtl ? 'rtl' : 'ltr'

const unmeasured = new Map<boolean, MarqueeSnapshot>()

/** The snapshot the parts render: the controller's once the Root is bound, else the unmeasured one. */
export function getMarqueeSnapshot(state: MarqueeView): MarqueeSnapshot {
  if (state.snapshot) return state.snapshot
  const { playing } = state
  let snapshot = unmeasured.get(playing)
  if (!snapshot) {
    snapshot = {
      version: 0,
      ...UNMEASURED,
      reducedMotion: false,
      state: getInitialMarqueePlaybackState(playing),
    }
    unmeasured.set(playing, snapshot)
  }
  return snapshot
}

/** The state every part renders with; `undefined` outside a Root. */
export function getMarqueePartState(state: MarqueeView, options: MarqueeFlags): MarqueeState {
  if (options.outside) return undefined as never
  return getMarqueeState(getMarqueeSnapshot(state), {
    playing: state.playing,
    orientation: options.orientation,
    reverse: options.reverse,
  })
}

/** The number of copies the Content renders after the original. */
export const getMarqueeCopies = (state: MarqueeView, options: MarqueeFlags) =>
  options.outside ? 0 : getMarqueeSnapshot(state).copies

export interface MarqueeApi {
  readonly controller: MarqueeController
  /** The Root's element: the controller mounts on it, `actionsRef` is set; returns the stop. */
  attachRoot(element: Element): () => void
  /** After every commit of the Root. */
  sync(): void
  /** The Viewport's element; returns its removal. */
  attachViewport(element: Element): () => void
  /** A Content's element, `index` 0 for the original; returns its removal. */
  attachContent(index: number, element: Element): () => void
  /** The PlayControl's element: its text is observed; returns the stop. */
  attachPlayControl(element: Element): () => void
}

const controllers = new WeakMap<object, MarqueeController>()

function createApi(context: Context<any, any>): MarqueeApi {
  const state = () => context.state as MarqueeView
  const options = () => context.options as MarqueeFlags
  let controller = controllers.get(context.instance)
  if (!controller) {
    controller = new MarqueeController(() => {
      const current = options()
      return {
        playing: state().playing,
        controlled: current.playing !== undefined,
        orientation: current.orientation,
        reverse: current.reverse,
        speed: current.speed,
        loopCount: current.loopCount,
        overflowOnly: current.overflowOnly,
        direction: directionOf(current),
        setPlaying(playing, details) {
          if (details) {
            context.change(
              'playing' as never,
              playing as never,
              {
                reason: details.reason,
                event: details.event,
                trigger: details.trigger,
                shared: details,
              } as never,
            )
          } else {
            context.set('playing' as never, playing as never)
          }
        },
        onLoopComplete: (count) => options().onLoopComplete?.(count),
        onComplete: () => options().onComplete?.(),
      }
    })
    controllers.set(context.instance, controller)
  }
  const marquee = controller
  let viewport: Element | null = null
  let content: Element | null = null
  return {
    controller: marquee,
    attachRoot(element) {
      const stop = marquee.subscribe(() => context.set('snapshot', marquee.getSnapshot()))
      marquee.mount(element as HTMLElement)
      context.set('snapshot', marquee.getSnapshot())
      if (content && !(viewport && contains(viewport, content))) {
        warnMarqueeContentOutsideViewport()
      }
      let actionsRef = options().actionsRef
      if (actionsRef) actionsRef.current = marquee.actions
      const stopRef = context.instance.watch((tracker) => {
        const next = context.instance.view(tracker).options.actionsRef as MarqueeFlags['actionsRef']
        if (next === actionsRef) return
        if (actionsRef) actionsRef.current = null
        actionsRef = next
        if (actionsRef) actionsRef.current = marquee.actions
      })
      return () => {
        stopRef()
        stop()
        marquee.dispose()
        if (actionsRef) actionsRef.current = null
      }
    },
    sync: () => marquee.sync(),
    attachViewport(element) {
      viewport = element
      marquee.setViewport(element as HTMLElement)
      return () => {
        if (viewport === element) viewport = null
        marquee.setViewport(null)
      }
    },
    attachContent(index, element) {
      if (index === 0) content = element
      marquee.setContent(index, element as HTMLElement)
      return () => {
        if (content === element) content = null
        marquee.setContent(index, null)
      }
    },
    attachPlayControl(element) {
      const release = marquee.registerPlayControl(element as HTMLElement)
      const stop = observeTriggerText(element, (text) => context.set('controlText', text))
      return () => {
        stop()
        release()
        context.set('controlText', null)
      }
    },
  }
}

const flag = (value: unknown) => (value ? '' : undefined)
const partState = getMarqueePartState

const stateAttrs = {
  'data-orientation': (state: MarqueeView, options: MarqueeFlags) =>
    partState(state, options)?.orientation,
  'data-playing': (state: MarqueeView, options: MarqueeFlags) =>
    flag(partState(state, options)?.playing),
  'data-paused': (state: MarqueeView, options: MarqueeFlags) =>
    flag(partState(state, options)?.paused),
  'data-reverse': (state: MarqueeView, options: MarqueeFlags) =>
    flag(partState(state, options)?.reverse),
  'data-overflowing': (state: MarqueeView, options: MarqueeFlags) =>
    flag(partState(state, options)?.overflowing),
  'data-completed': (state: MarqueeView, options: MarqueeFlags) =>
    flag(partState(state, options)?.completed),
  'data-reduced-motion': (state: MarqueeView, options: MarqueeFlags) =>
    flag(partState(state, options)?.reducedMotion),
}

/** Warns once the part is bound outside a Root. */
const outsideCheck = (name: string) => (_: Element, context: { options: MarqueeFlags }) => {
  if (context.options.outside) warnMarqueePartOutsideRoot(name)
}

interface PlayControlProps {
  'aria-label'?: string | undefined
  'aria-labelledby'?: string | undefined
  text?: string | undefined
  nativeButton?: boolean | undefined
}

const isControlDisabled = (state: MarqueeView, options: MarqueeFlags) =>
  !options.outside && options.overflowOnly && !getMarqueeSnapshot(state).overflowing

const labelsCache = new WeakMap<object, MarqueeLabels>()
const DEFAULT_LABELS = /* @__PURE__ */ getMarqueeLabels(undefined)
const labelsOf = (labels: Partial<MarqueeLabels> | undefined) => {
  if (!labels) return DEFAULT_LABELS
  let merged = labelsCache.get(labels)
  if (!merged) labelsCache.set(labels, (merged = getMarqueeLabels(labels)))
  return merged
}

/**
 * Marquee as a primitive (01 · The primitive): a Root whose `MarqueeController`, one per
 * instance, measures the Viewport and the original Content once the Root is bound, runs the
 * motion and holds it on hover, a touch press and keyboard focus; a PlayControl (`pressable`)
 * named by what pressing it does; the Viewport, which clips the Content and carries its CSS
 * variables; and the Content, rendered once as the original (`index` 0) and once per copy the
 * snapshot asks for. Before the Root is bound the parts render the unmeasured snapshot: no copy
 * and no motion, as the server does. Parts of the `outside` instance render no state and warn.
 */
export const marqueePrimitive = /* @__PURE__ */ definePrimitive({
  name: 'marquee',
  options: marqueeOptions,
  uses: [
    /* @__PURE__ */ pressable({
      slot: 'playControl',
      disabled: (state: MarqueeView, options: MarqueeFlags) => isControlDisabled(state, options),
      native: (_: unknown, props: { nativeButton?: boolean }) => props.nativeButton ?? true,
      focusableWhenDisabled: () => true,
    }),
  ],
  state: () => ({
    snapshot: null as MarqueeSnapshot | null,
    controlText: null as string | null,
  }),
  api: (context) => createApi(context as never),
  slots: (slot) => ({
    root: slot({
      attrs: {
        role: 'marquee',
        'aria-live': 'off',
        ...stateAttrs,
      },
      bind: (el, part) => part.api.attachRoot(el),
      state: getMarqueePartState,
    }),
    playControl: slot({
      props: {
        nativeButton: /* @__PURE__ */ opt.boolean({
          default: true,
          doc: 'Whether the component renders a native `<button>` element when replacing it\nvia the `render` prop.\nSet to `false` if the rendered element is not a button (for example, `<div>`).',
        }),
        'aria-label': /* @__PURE__ */ opt.string({ internal: true }),
        'aria-labelledby': /* @__PURE__ */ opt.string({ internal: true }),
        /** The text of the children outside `aria-hidden` elements, which names the control. */
        text: /* @__PURE__ */ opt.string({ internal: true }),
      },
      attrs: {
        'aria-label': (state, options, props) => {
          const own = (props as PlayControlProps)['aria-label']
          if (own !== undefined || options.outside) return own
          const named = isMarqueePlayControlNamed({
            label: own,
            labelledBy: (props as PlayControlProps)['aria-labelledby'],
            text: state.controlText ?? (props as PlayControlProps).text ?? '',
          })
          return named
            ? undefined
            : getMarqueePlayControlName(labelsOf(options.labels), state.playing)
        },
        'aria-labelledby': (_, __, props) => (props as PlayControlProps)['aria-labelledby'],
        // Enabled, the control writes no `aria-disabled` (not `"false"`).
        'aria-disabled': (state, options) =>
          isControlDisabled(state, options as MarqueeFlags) ? 'true' : undefined,
        ...stateAttrs,
      },
      press: ({ el, api, options }, event) => {
        if (!options.outside) api.controller.press(event, el)
      },
      bind: (el, part) => {
        outsideCheck('PlayControl')(el, part)
        return part.options.outside ? undefined : part.api.attachPlayControl(el)
      },
      state: getMarqueePartState,
    }),
    viewport: slot({
      attrs: {
        style: (state, options) =>
          options.outside
            ? undefined
            : styleToString(
                getMarqueeViewportProps(getMarqueeSnapshot(state), {
                  orientation: options.orientation,
                  direction: directionOf(options as MarqueeFlags),
                }).style as Record<string, unknown>,
              ),
        ...stateAttrs,
      },
      bind: (el, part) => {
        outsideCheck('Viewport')(el, part)
        return part.options.outside ? undefined : part.api.attachViewport(el)
      },
      state: getMarqueePartState,
    }),
    content: slot({
      props: {
        /** 0 for the original, 1 to n for the copies. */
        index: /* @__PURE__ */ opt.number({ internal: true }),
      },
      attrs: {
        'aria-hidden': (_, options, props) =>
          !options.outside && (props.index ?? 0) > 0 ? 'true' : undefined,
        'data-copy': (_, options, props) => flag(!options.outside && (props.index ?? 0) > 0),
        'data-index': (_, options, props) =>
          options.outside ? undefined : String(props.index ?? 0),
        style: (state, options, props) => {
          if (options.outside) return undefined
          return styleToString(
            getMarqueeContentProps(getMarqueeSnapshot(state), {
              index: props.index ?? 0,
              playing: state.playing,
              orientation: options.orientation,
              reverse: options.reverse,
              loopCount: options.loopCount,
              overflowOnly: options.overflowOnly,
            }).style as Record<string, unknown>,
          )
        },
        ...stateAttrs,
      },
      bind: (el, part) => {
        outsideCheck('Content')(el, part)
        if (part.options.outside) return undefined
        const index = (part.props as { index?: number }).index ?? 0
        return part.api.attachContent(index, el)
      },
      state: getMarqueePartState,
    }),
  }),
})

/** The element each part renders as (`scripts/ui/gen-parts.ts`). */
export const marqueeTags = {
  root: 'div',
  playControl: 'button',
  viewport: 'div',
  content: 'div',
} as const

const STATE_ATTRIBUTES = {
  'data-orientation': 'Indicates the motion axis.',
  'data-playing': 'Present while the motion is on.',
  'data-paused': 'Present while the motion is on but held by hover or a touch press.',
  'data-reverse': 'Present when the content moves toward the inline end (or the block end).',
  'data-overflowing': 'Present while the content does not fit in the Viewport.',
  'data-completed': 'Present once a finite `loopCount` has run.',
  'data-reduced-motion': 'Present while the user asks for reduced motion.',
}

/** The text of the docs data (`scripts/ui/docs/primitive.ts`): what the descriptors cannot hold. */
export const marqueeDocs = {
  component: 'Marquee',
  source: 'packages/ui-dom/src/marquee.ts',
  parts: {
    Root: {
      slot: 'root',
      export: 'MarqueeRoot',
      description:
        'Groups all parts of the marquee: content that scrolls on its own, in a loop, with a control\nthat stops it. Renders a `<div>` element.',
      options: true,
      props: {
        defaultPlaying: {
          description:
            'Whether the motion is on when the component is initially rendered. Under\n`prefers-reduced-motion: reduce` it starts off.',
        },
        onPlayingChange: {
          type: '((playing: boolean, eventDetails: MarqueeRootPlayingChangeEventDetails) => void)',
          description: 'Event handler called when the motion starts or stops.',
        },
        orientation: { type: 'MarqueeOrientation' },
        loopCount: { default: 'Infinity' },
        onLoopComplete: { type: '((count: number) => void)' },
        onComplete: { type: '(() => void)' },
        labels: { type: 'Partial<MarqueeLabels>' },
        actionsRef: { type: 'React.RefObject<MarqueeRootActions | null>' },
      },
      attributes: STATE_ATTRIBUTES,
    },
    PlayControl: {
      slot: 'playControl',
      export: 'MarqueePlayControl',
      accepted: ['aria-label', 'aria-labelledby'],
      description:
        'Starts and stops the motion; named by what pressing it does. Place it before the Viewport.\nRenders a `<button>` element.',
      attributes: STATE_ATTRIBUTES,
    },
    Viewport: {
      slot: 'viewport',
      export: 'MarqueeViewport',
      description:
        'The box that clips the moving content on its axis. Its CSS `gap` is the space between copies.\nRenders a `<div>` element.',
      attributes: STATE_ATTRIBUTES,
      cssVariables: {
        '--marquee-duration': {
          description: 'The duration of one pass, in seconds; `0s` before the first measurement.',
          type: 'string',
        },
        '--marquee-gap': {
          description: "The Viewport's gap on the motion axis, in pixels.",
          type: 'string',
        },
        '--marquee-translate': {
          description: 'The end of the keyframe for the axis and the direction.',
          type: 'string',
        },
      },
    },
    Content: {
      slot: 'content',
      export: 'MarqueeContent',
      description:
        'The moving content, drawn once and then once more per copy needed to fill the Viewport; the\ncopies are hidden from assistive technology and left out of the tab order.\nRenders a `<div>` element.',
      attributes: {
        ...STATE_ATTRIBUTES,
        'data-index': 'The position of the Content: 0 for the original, 1 to n for the copies.',
        'data-copy': 'Present on each copy of the content.',
      },
    },
  },
}

export const marqueeTree: PartTree = {
  component: 'Marquee',
  root: {
    part: 'Root',
    props: { 'aria-label': 'News' },
    options: true,
    children: [
      { part: 'PlayControl', when: 'control' },
      {
        part: 'Viewport',
        props: { style: { height: 100 } },
        children: [
          {
            part: 'Content',
            children: [
              { part: 'a', props: { href: '#one' }, children: ['One'] },
              { part: 'a', props: { href: '#two' }, children: ['Two'] },
            ],
          },
        ],
      },
    ],
  },
}
