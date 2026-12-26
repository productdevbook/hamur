import {
  REASONS,
  STORIES_CONTROL_WARNING,
  STORIES_DEFAULTS,
  STORIES_LOOP_WARNING,
  STORIES_PROGRESS,
  STORIES_ROTATION,
  createGenericEventDetails,
  getStoriesDuration,
  getStoriesIndex,
  getStoriesItemName,
  getStoriesKeyDirection,
  getStoriesLabels,
  getStoriesMediaDuration,
  getStoriesProgress,
  getStoriesStatus,
  getStoriesStep,
  reduceRotation,
} from '@hamur/ui-core'
import type {
  StoriesCompleteEventDetails,
  StoriesCompleteReason,
  StoriesDirection,
  StoriesHold,
  StoriesItemSeenEventDetails,
  StoriesLabels,
  StoriesRotation,
  StoriesRotationEvent,
  StoriesStartReachedEventDetails,
} from '@hamur/ui-core'
import { defineOptions, definePrimitive, opt, pressable, ref } from '@hamur/ui-core/primitive/index'
import type {
  AnyInstance,
  ChangeInit,
  PartContext,
  PartTree,
  ResolvedOptions,
} from '@hamur/ui-core/primitive/index'
import { addEventListener } from '@hamur/ui-utils/addEventListener'
import { ownerDocument, ownerWindow } from '@hamur/ui-utils/owner'
import { activeElement, closest, contains, getTarget } from '@hamur/ui-utils/shadowDom'
import { warn } from '@hamur/ui-utils/warn'
import { isEditableTarget } from './editable-target'
import { LongPressController } from './long-press'
import { matchesFocusVisible } from './popups/element'
import { Frame, Timeout } from './popups/timeout'
import { focusWithTabIndex } from './temporary-focus'

export interface StoriesActions {
  play(): void
  pause(): void
  previous(): void
  next(): void
  /** Starts the current item over. */
  restart(): void
}

const storiesOptions = /* @__PURE__ */ defineOptions({
  count: /* @__PURE__ */ opt.number({
    required: true,
    doc: 'The number of items. The items are named, and the last one is known, from it.',
  }),
  value: /* @__PURE__ */ opt.number({
    controlled: true,
    default: STORIES_DEFAULTS.value,
    reasons: [
      REASONS.autoplay,
      REASONS.previousPress,
      REASONS.nextPress,
      REASONS.keyboard,
      REASONS.imperativeAction,
    ],
    doc: 'The index of the current item, 0-based. Use when controlled.',
  }),
  playing: /* @__PURE__ */ opt.boolean({
    controlled: true,
    default: STORIES_DEFAULTS.playing,
    reasons: [
      REASONS.autoplayPress,
      REASONS.focusIn,
      REASONS.initial,
      REASONS.autoplay,
      REASONS.imperativeAction,
    ],
    doc: 'Whether the items play and advance. Use when controlled.',
  }),
  muted: /* @__PURE__ */ opt.boolean({
    controlled: true,
    default: STORIES_DEFAULTS.muted,
    reasons: [REASONS.triggerPress, REASONS.autoplay],
    doc: 'Whether every `video` and `audio` in the Root is muted. Use when controlled.',
  }),
  duration: /* @__PURE__ */ opt.number({
    default: STORIES_DEFAULTS.duration,
    doc: 'The time an item without a video or audio is shown, in milliseconds.',
  }),
  onItemSeen: /* @__PURE__ */ opt.callback<
    (index: number, eventDetails: StoriesItemSeenEventDetails) => void
  >({
    doc: 'Event handler called once per item, when it is on the screen and loaded.',
  }),
  onComplete: /* @__PURE__ */ opt.callback<(eventDetails: StoriesCompleteEventDetails) => void>({
    doc: 'Event handler called when the last item ends, or when Next is pressed on it.',
  }),
  onStartReached: /* @__PURE__ */ opt.callback<
    (eventDetails: StoriesStartReachedEventDetails) => void
  >({
    doc: 'Event handler called when Previous is pressed on the first item, which then starts over.',
  }),
  labels: /* @__PURE__ */ opt.value<Partial<StoriesLabels>>({
    doc: 'The texts, in English by default. `{index}` and `{count}` are replaced in `item`.',
  }),
  actionsRef: /* @__PURE__ */ opt.value<{ current: StoriesActions | null }>({
    doc: 'A ref to imperative actions: `play()`, `pause()`, `previous()`, `next()` and `restart()`.',
  }),
})

export type StoriesOptions = ResolvedOptions<typeof storiesOptions>

export interface StoriesView {
  readonly value: number
  readonly playing: boolean
  readonly muted: boolean
  readonly rotation: StoriesRotation
  /** Whether the press on the Viewport or a zone has lasted long enough to be a hold. */
  readonly held: boolean
  /** Whether the last item has ended, or was left with Next. */
  readonly ended: boolean
  /** The bound AutoplayControls. */
  readonly controls: number
  /** Stopped by the browser or reduced motion while a controlled `playing` still says it plays. */
  readonly blocked: boolean
  /** Muted by the browser while a controlled `muted` still says there is sound. */
  readonly silenced: boolean
}

const isPlaying = (state: StoriesView) => state.playing && !state.blocked
const isMuted = (state: StoriesView) => state.muted || state.silenced
const statusOf = (state: StoriesView) =>
  getStoriesStatus(state.rotation, isPlaying(state), state.ended)

export interface StoriesApi {
  /** The Root's element (its `bind`): the clock runs while it is attached. */
  attachRoot(element: HTMLElement): () => void
  attachViewport(element: HTMLElement): () => void
  attachItem(element: HTMLElement, part: PartContext): () => void
  attachSegment(element: HTMLElement, part: PartContext): () => void
  /** Counts an AutoplayControl while it is bound. */
  attachControl(): () => void
  /** A pointer went down on the Viewport or a zone. */
  pressStart(event: PointerEvent, element: Element): void
  rootKeyDown(event: KeyboardEvent, element: Element): void
  /** Focus moved in or out of the Viewport. */
  viewportFocus(focused: EventTarget | null): void
  step(direction: StoriesDirection, event: Event, trigger: Element): void
  togglePlaying(event: Event): void
  toggleMuted(event: Event): void
}

const MEDIA = 'video,audio'
const REDUCED_MOTION_QUERY = '(prefers-reduced-motion: reduce)'
const HAVE_CURRENT_DATA = 2
const NETWORK_LOADING = 2
const NETWORK_NO_SOURCE = 3

const hasSource = (media: HTMLMediaElement) =>
  Boolean(
    media.currentSrc ||
    media.srcObject ||
    media.hasAttribute('src') ||
    media.querySelector('source'),
  )

interface IndexedPart {
  readonly index: number
  readonly duration?: number | undefined
}

function createStoriesRuntime(context: {
  instance: AnyInstance
  state: object
  options: object
  set(key: string, value: unknown): void
  change(key: string, value: unknown, init: ChangeInit<string, unknown>): boolean
}): StoriesApi {
  const { instance } = context
  const state = context.state as StoriesView
  const options = context.options as StoriesOptions

  let root: HTMLElement | null = null
  let viewport: HTMLElement | null = null
  const items = new Map<number, { element: HTMLElement; part: PartContext }>()
  const segments = new Map<number, HTMLElement>()

  /** The current item, as the clock runs for it. */
  let shownIndex = -1
  let shown: HTMLElement | null = null
  let media: HTMLMediaElement | null = null
  let mediaEvents: AbortController | undefined
  let mediaFailed = false
  let mediaWaiting = false
  /** The `muted` every media in the Root was given, `undefined` when one was added since. */
  let mutedApplied: boolean | undefined
  /** The `play()` whose promise is open. */
  let attempt: object | null = null

  /** The ms shown of a timed item. */
  let elapsed = 0
  /** When `elapsed` was last added to, `null` while the clock stands. */
  let countedAt: number | null = null
  let progress = 0
  /** Whether the current item has run out: it is not started again before it is left or restarted. */
  let finished = false
  const seen = new Set<number>()
  const frame = new Frame()

  /** Whether it is known if the Root is on the screen. */
  let located = false
  let reducedMotionRead = false
  let pointerPressing = false
  let pressElement: Element | null = null
  let syncing = false
  let stale = false
  let wasPlaying = state.playing
  let wasMuted = state.muted
  let wasOn = isPlaying(state)

  const itemDuration = () =>
    (items.get(shownIndex)?.part.props as IndexedPart | undefined)?.duration

  const isActive = () => shown !== null && located && !finished && statusOf(state).active

  /** Runs a rotation event; returns whether the change it asks for was made. */
  const dispatch = (event: StoriesRotationEvent, nativeEvent?: Event) => {
    const before = { ...state.rotation, playing: isPlaying(state) }
    const { state: next, change } = reduceRotation(before, event)
    const isMade =
      change === null ||
      context.change('playing', change.playing, { reason: change.reason, event: nativeEvent })
    const rotation = { ...state.rotation }
    if (event.type === 'hold') rotation[event.hold] = event.held
    else if (isMade) rotation.userStarted = next.userStarted
    const keys = Object.keys(rotation) as (keyof StoriesRotation)[]
    if (keys.some((key) => rotation[key] !== state.rotation[key])) context.set('rotation', rotation)
    return isMade
  }
  const hold = (name: StoriesHold, held: boolean) => {
    if (state.rotation[name] !== held) dispatch({ type: 'hold', hold: name, held })
  }

  const press = new LongPressController(() => ({
    element: pressElement,
    pointerTypes: ['mouse', 'touch', 'pen'],
    onPressStart: () => hold('pressed', true),
    onLongPress: () => context.set('held', true),
    onPressEnd: () =>
      instance.batch(() => {
        context.set('held', false)
        hold('pressed', false)
      }),
  }))

  const draw = (value: number) => {
    progress = value
    segments.get(shownIndex)?.style.setProperty(STORIES_PROGRESS, String(value))
  }

  // -------------------------------------------------------------------------------------------
  // The media of the current item
  // -------------------------------------------------------------------------------------------

  const isMediaBroken = (element: HTMLMediaElement) =>
    mediaFailed ||
    element.error != null ||
    element.networkState === NETWORK_NO_SOURCE ||
    !hasSource(element)

  /** The media, while it plays at all. */
  const getMedia = () => (media && !isMediaBroken(media) ? media : null)

  /** The media, while its time is the clock: not an endless stream. */
  const getClock = () => {
    const element = getMedia()
    return element && element.duration !== Infinity ? element : null
  }

  const isLoading = () => {
    if (!shown) return false
    const element = getMedia()
    if (element) {
      if (mediaWaiting) return true
      if (element.readyState >= HAVE_CURRENT_DATA) return false
      // A browser may wait for `play()` before it loads more: then a stopped item is not loading.
      return isActive() || element.networkState === NETWORK_LOADING
    }
    return Array.from(shown.querySelectorAll('img')).some((image) => !image.complete)
  }

  const pauseMedia = () => {
    attempt = null
    if (media && !media.paused) media.pause()
  }

  /** Pauses the media of the item, and what else its content plays. */
  const pauseContent = () => {
    pauseMedia()
    for (const each of shown?.querySelectorAll<HTMLMediaElement>(MEDIA) ?? []) {
      if (!each.paused) each.pause()
    }
  }

  const block = () => {
    if (state.playing) context.set('blocked', true)
  }
  const blockPlaying = () => {
    dispatch({ type: 'autoplay-stop' })
    block()
  }

  const playMedia = (element: HTMLMediaElement) => {
    const token = (attempt = {})
    const onReject = (error: unknown) => {
      if (attempt !== token) return
      attempt = null
      const name = (error as { name?: string } | null)?.name
      // The source was replaced: its own events play it again.
      if (name === 'AbortError') return
      if (name === 'NotSupportedError') {
        mediaFailed = true
        sync()
        return
      }
      if (element.muted || !context.change('muted', true, { reason: REASONS.autoplay })) {
        blockPlaying()
        return
      }
      if (!state.muted) context.set('silenced', true)
      sync()
    }
    let playing: Promise<void> | undefined
    try {
      playing = element.play()
    } catch (error) {
      onReject(error)
      return
    }
    Promise.resolve(playing).then(() => {
      if (attempt === token) attempt = null
    }, onReject)
  }

  /** The browser or the system paused the media: the control has to say so. */
  const handleMediaPause = () => {
    mediaWaiting = false
    if (media?.paused && !media.ended && isActive()) blockPlaying()
    sync()
  }

  const adoptMedia = () => {
    const next = shown?.querySelector<HTMLMediaElement>(MEDIA) ?? null
    if (next === media) return false
    pauseMedia()
    mediaEvents?.abort()
    mediaEvents = undefined
    media = next
    mediaFailed = false
    mediaWaiting = false
    if (!next) return true
    if (next.currentTime !== 0) next.currentTime = 0
    next.muted = isMuted(state)
    if (process.env.NODE_ENV !== 'production' && next.loop) warn(STORIES_LOOP_WARNING)
    mediaEvents = new AbortController()
    const { signal } = mediaEvents
    const listen = (types: string[], listener: () => void) => {
      for (const type of types) next.addEventListener(type, listener, { signal })
    }
    listen(['waiting'], () => {
      mediaWaiting = true
      sync()
    })
    listen(['playing', 'canplay', 'seeked'], () => {
      mediaWaiting = false
      sync()
    })
    listen(['emptied'], () => {
      mediaFailed = false
      attempt = null
      restart()
    })
    listen(['loadstart', 'loadeddata', 'durationchange', 'suspend', 'ended', 'error'], sync)
    listen(['pause'], handleMediaPause)
    return true
  }

  const applyMuted = () => {
    const muted = isMuted(state)
    if (mutedApplied === muted) return
    mutedApplied = muted
    for (const element of root?.querySelectorAll<HTMLMediaElement>(MEDIA) ?? []) {
      if (element.muted !== muted) element.muted = muted
    }
  }

  // -------------------------------------------------------------------------------------------
  // The clock
  // -------------------------------------------------------------------------------------------

  /** Adds the time since the last call; returns whether the item is over. */
  const count = () => {
    if (countedAt === null) return false
    const now = performance.now()
    const duration = getStoriesDuration(itemDuration(), options.duration)
    const clock = getClock()
    let isOver: boolean
    if (clock) {
      const time = clock.currentTime * 1000
      const end = getStoriesMediaDuration(clock.duration * 1000, itemDuration())
      draw(getStoriesProgress(time, end))
      // Where a source that breaks from here on is taken over.
      elapsed = progress * duration
      // The media's own end comes as `ended`.
      isOver = end < clock.duration * 1000 && time >= end
    } else {
      elapsed += now - countedAt
      draw(getStoriesProgress(elapsed, duration))
      isOver = elapsed >= duration
    }
    countedAt = now
    return isOver
  }

  const tick = () => {
    if (count()) finish()
    else frame.request(tick)
  }

  const stopClock = () => {
    countedAt = null
    frame.cancel()
  }

  const complete = (reason: StoriesCompleteReason, event?: Event) => {
    if (state.ended) return
    finished = true
    stopClock()
    draw(1)
    pauseContent()
    context.set('ended', true)
    options.onComplete?.(createGenericEventDetails(reason, event) as StoriesCompleteEventDetails)
  }

  const finish = () => {
    finished = true
    stopClock()
    draw(1)
    pauseContent()
    const step = getStoriesStep('next', shownIndex, options.count)
    if (step.type === 'go') context.change('value', step.value, { reason: REASONS.autoplay })
    else if (step.type === 'complete') complete(REASONS.autoplay)
  }

  const restart = () => {
    finished = false
    elapsed = 0
    mediaWaiting = false
    stopClock()
    if (media && media.currentTime !== 0) media.currentTime = 0
    draw(0)
    if (state.ended) context.set('ended', false)
    sync()
  }

  // -------------------------------------------------------------------------------------------
  // Reactions to the state
  // -------------------------------------------------------------------------------------------

  let contents: MutationObserver | undefined
  const settled = new Timeout()

  /**
   * Reads the content again once the browser has processed a change of it: a removed element may
   * send no `focusout`, and an image is `complete` until its new source is taken up.
   */
  const settle = () =>
    settled.start(0, () => {
      if (!root) return
      readFocus(activeElement(ownerDocument(root)))
      sync()
    })

  const show = (index: number, element: HTMLElement | null) => {
    const last = shown
    const isMoved = index !== shownIndex
    stopClock()
    pauseContent()
    // The item that had the focus is about to be hidden.
    if (last && isMoved && viewport && contains(last, activeElement(ownerDocument(last)))) {
      focusWithTabIndex(viewport)
    }
    contents?.disconnect()
    shownIndex = index
    shown = element
    elapsed = 0
    finished = false
    for (const [of, segment] of segments) {
      if (of !== index) segment.style.removeProperty(STORIES_PROGRESS)
    }
    draw(0)
    if (state.ended) context.set('ended', false)
    adoptMedia()
    if (!element) return
    const Mutations = (ownerWindow(element) as typeof globalThis).MutationObserver
    if (!Mutations) return
    contents ??= new Mutations(() => {
      mutedApplied = undefined
      if (adoptMedia()) elapsed = 0
      sync()
      settle()
    })
    contents.observe(element, {
      childList: true,
      subtree: true,
      attributeFilter: ['src', 'srcset'],
    })
  }

  const report = () => {
    if (!shown || !located || seen.has(shownIndex)) return
    const { hidden, offscreen, loading } = state.rotation
    const element = getMedia()
    if (hidden || offscreen || loading) return
    if (element && element.readyState < HAVE_CURRENT_DATA) return
    seen.add(shownIndex)
    options.onItemSeen?.(
      shownIndex,
      createGenericEventDetails(REASONS.none) as StoriesItemSeenEventDetails,
    )
  }

  const update = () => {
    const index = getStoriesIndex(state.value, options.count)
    const element = items.get(index)?.element ?? null
    if (index !== shownIndex || element !== shown) show(index, element)
    if (state.playing !== wasPlaying) {
      wasPlaying = state.playing
      context.set('blocked', false)
      if (wasPlaying && finished) restart()
    }
    if (state.muted !== wasMuted) {
      wasMuted = state.muted
      context.set('silenced', false)
    }
    applyMuted()
    hold('loading', isLoading())
    const player = getMedia()
    if (!isActive()) pauseMedia()
    else if (player?.ended) finish()
    else if (player?.paused && !attempt) playMedia(player)
    // A hold leaves the item's other media to the control it may come from.
    if (wasOn && !isPlaying(state)) pauseContent()
    wasOn = isPlaying(state)
    if (isActive() && !state.rotation.loading) {
      if (countedAt === null) {
        countedAt = performance.now()
        frame.request(tick)
      }
    } else if (countedAt !== null) {
      count()
      stopClock()
    }
    report()
  }

  /** Brings the clock and the media in line with the state; a change it makes itself runs it again. */
  const sync = () => {
    if (!root) return
    stale = true
    if (syncing) return
    syncing = true
    try {
      while (stale && root) {
        stale = false
        update()
      }
    } finally {
      syncing = false
    }
  }

  const readFocus = (focused: EventTarget | null) =>
    hold('focusWithin', contains(viewport, focused as Element | null))

  const move = (
    direction: StoriesDirection,
    reason: 'previous-press' | 'next-press' | 'keyboard' | 'imperative-action',
    event?: Event,
    trigger?: Element,
  ) => {
    const index = getStoriesIndex(state.value, options.count)
    const step = getStoriesStep(direction, index, options.count)
    if (step.type === 'go') context.change('value', step.value, { reason, event, trigger })
    else if (step.type === 'complete') complete(reason as StoriesCompleteReason, event)
    else if (step.type === 'restart') {
      restart()
      options.onStartReached?.(
        createGenericEventDetails(reason, event) as StoriesStartReachedEventDetails,
      )
    }
  }

  const play = (event: StoriesRotationEvent, nativeEvent?: Event) => {
    if (dispatch(event, nativeEvent)) context.set('blocked', false)
  }

  const actions: StoriesActions = {
    play() {
      play({ type: 'play' })
      if (state.playing && state.ended) restart()
    },
    pause: () => void dispatch({ type: 'stop' }),
    previous: () => move('previous', REASONS.imperativeAction),
    next: () => move('next', REASONS.imperativeAction),
    restart,
  }

  const attachIndexed = (
    part: PartContext,
    add: (index: number) => () => void,
    onProps: () => void,
  ) => {
    const read = () => (part.props as IndexedPart).index
    let index = read()
    let remove = add(index)
    const stop = part.watchProps?.(() => {
      if (read() !== index) {
        remove()
        index = read()
        remove = add(index)
      }
      onProps()
    })
    return () => {
      stop?.()
      remove()
    }
  }

  return {
    attachRoot(element) {
      const doc = ownerDocument(element)
      const win = ownerWindow(element) as Window & typeof globalThis
      root = element
      const stops: (() => void)[] = []

      if (!reducedMotionRead) {
        reducedMotionRead = true
        if (
          win.matchMedia?.(REDUCED_MOTION_QUERY).matches &&
          dispatch({ type: 'reduced-motion' })
        ) {
          block()
        }
      }

      const Intersections = win.IntersectionObserver
      located = !Intersections
      if (Intersections) {
        const observer = new Intersections((entries) => {
          const entry = entries.at(-1)
          if (!entry) return
          located = true
          hold('offscreen', !entry.isIntersecting)
          sync()
        })
        observer.observe(element)
        stops.push(() => observer.disconnect())
      }

      const readVisibility = () => hold('hidden', doc.visibilityState === 'hidden')
      readVisibility()
      stops.push(addEventListener(doc, 'visibilitychange', readVisibility))

      const release = () => {
        pointerPressing = false
      }
      stops.push(
        addEventListener(
          element,
          'pointerdown',
          () => {
            pointerPressing = true
          },
          true,
        ),
        addEventListener(doc, 'pointerup', release, true),
        addEventListener(doc, 'pointercancel', release, true),
        addEventListener(element, 'focusin', (event) => {
          if (!pointerPressing && matchesFocusVisible(getTarget(event) as Element | null)) {
            dispatch({ type: 'focus-visible-in' }, event)
          }
        }),
        // Media and image events do not bubble.
        addEventListener(
          element,
          'play',
          (event) => {
            const target = getTarget(event) as HTMLMediaElement
            const isOther = target !== media && !contains(shown, target)
            if (isOther || (target === media && !isActive())) target.pause()
          },
          true,
        ),
        addEventListener(element, 'load', sync, true),
        addEventListener(element, 'error', sync, true),
      )

      let actionsRef: StoriesOptions['actionsRef']
      stops.push(
        instance.watch((tracker) => {
          const next = instance.view(tracker).options.actionsRef as typeof actionsRef
          if (next === actionsRef) return
          if (actionsRef) actionsRef.current = null
          actionsRef = next
          if (actionsRef) actionsRef.current = actions
        }),
        () => {
          if (actionsRef) actionsRef.current = null
        },
      )

      stops.push(
        instance.watch((tracker) => {
          const view = instance.view(tracker)
          const { value, playing, muted, rotation, ended, blocked, silenced } =
            view.state as StoriesView
          const { count: total, duration } = view.options as StoriesOptions
          void [value, playing, muted, rotation, ended, blocked, silenced, total, duration]
          sync()
        }),
      )

      if (process.env.NODE_ENV !== 'production') {
        const checks = new Timeout()
        stops.push(
          instance.watch((tracker) => {
            if ((instance.view(tracker).state as StoriesView).controls > 0) checks.clear()
            else checks.start(0, () => warn(STORIES_CONTROL_WARNING))
          }),
          checks.clear,
        )
      }

      return () => {
        for (const stop of stops) stop()
        press.dispose()
        stopClock()
        settled.clear()
        pauseContent()
        contents?.disconnect()
        contents = undefined
        mediaEvents?.abort()
        mediaEvents = undefined
        media = null
        shown = null
        shownIndex = -1
        root = null
      }
    },
    attachViewport(element) {
      viewport = element
      return () => {
        if (viewport === element) viewport = null
        settle()
      }
    },
    attachItem(element, part) {
      return attachIndexed(
        part,
        (index) => {
          const entry = { element, part }
          items.set(index, entry)
          mutedApplied = undefined
          sync()
          return () => {
            if (items.get(index) === entry) items.delete(index)
            sync()
            settle()
          }
        },
        sync,
      )
    },
    attachSegment(element, part) {
      return attachIndexed(
        part,
        (index) => {
          segments.set(index, element)
          if (index === shownIndex) draw(progress)
          return () => {
            if (segments.get(index) === element) segments.delete(index)
            element.style.removeProperty(STORIES_PROGRESS)
          }
        },
        () => {},
      )
    },
    attachControl() {
      context.set('controls', state.controls + 1)
      return () => context.set('controls', state.controls - 1)
    },
    pressStart(event, element) {
      const target = getTarget(event) as Element | null
      if (
        isEditableTarget(target, element as HTMLElement) ||
        closest(target, 'video[controls],audio[controls]')
      ) {
        return
      }
      pressElement = element
      press.onPointerDown(event)
    },
    rootKeyDown(event, element) {
      const target = getTarget(event) as Element | null
      if (
        event.defaultPrevented ||
        event.altKey ||
        event.ctrlKey ||
        event.metaKey ||
        event.shiftKey ||
        isEditableTarget(target, element as HTMLElement) ||
        closest(target, 'video[controls],audio[controls]')
      ) {
        return
      }
      const isRtl = ownerWindow(element).getComputedStyle(element).direction === 'rtl'
      const direction = getStoriesKeyDirection(event.key, isRtl)
      if (!direction) return
      event.preventDefault()
      move(direction, REASONS.keyboard, event, target ?? undefined)
    },
    viewportFocus: readFocus,
    step(direction, event, trigger) {
      move(
        direction,
        direction === 'next' ? REASONS.nextPress : REASONS.previousPress,
        event,
        trigger,
      )
    },
    togglePlaying: (event) => play({ type: 'control-press' }, event),
    toggleMuted(event) {
      const muted = !isMuted(state)
      if (context.change('muted', muted, { reason: REASONS.triggerPress, event })) {
        context.set('silenced', false)
      }
    },
  }
}

// A renderer that keeps a destroyed instance (StrictMode) builds the api again: what was seen stays.
const runtimes = new WeakMap<AnyInstance, StoriesApi>()

const on = (flag: unknown) => (flag ? '' : undefined)
const text = (label: string) => label || undefined

const nativeButton = () =>
  /* @__PURE__ */ opt.boolean({
    default: true,
    doc: 'Whether the component renders a native `<button>` element when replacing it\nvia the `render` prop.\nSet to `false` if the rendered element is not a button (for example, `<div>`).',
  })

const button = (slot: string) =>
  /* @__PURE__ */ pressable({
    slot,
    disabled: () => false,
    native: (_: unknown, props: { nativeButton?: boolean }) => props.nativeButton ?? true,
  })

const isCurrent = (state: StoriesView, options: StoriesOptions, props: IndexedPart) =>
  props.index === getStoriesIndex(state.value, options.count)

const isComplete = (state: StoriesView, options: StoriesOptions, props: IndexedPart) =>
  props.index < getStoriesIndex(state.value, options.count)

const NO_CALLOUT = '-webkit-touch-callout: none;'

const zone = (direction: StoriesDirection) => ({
  props: { nativeButton: nativeButton() },
  attrs: {
    'aria-controls': /* @__PURE__ */ ref('viewport'),
    'aria-label': (_: StoriesView, options: StoriesOptions) =>
      text(getStoriesLabels(options.labels)[direction]),
    style: `touch-action: manipulation; ${NO_CALLOUT}`,
  },
  on: {
    pointerdown: (event: PointerEvent, part: { el: Element; api: StoriesApi }) =>
      part.api.pressStart(event, part.el),
  },
  press: (part: { el: Element; api: StoriesApi }, event: Event) =>
    part.api.step(direction, event, part.el),
})

/**
 * Stories as a primitive: a Root for one group of timed items, of which the current one is shown.
 * While bound, the current item follows its video or audio, or its `duration` once its images have
 * loaded, writes `--stories-progress` on its ProgressSegment and goes on to the next. A press on
 * the Viewport or a zone, focus in the Viewport, a hidden page, a Root off the screen and loading
 * hold it; the AutoplayControl, keyboard focus and reduced motion stop it. Navigation does not. The
 * items are indexed by a prop, so the server renders their names and which one is shown.
 */
export const storiesPrimitive = /* @__PURE__ */ definePrimitive({
  name: 'stories',
  options: storiesOptions,
  uses: [button('autoplayControl'), button('muteButton'), button('previous'), button('next')],
  state: () => ({
    rotation: STORIES_ROTATION,
    held: false,
    ended: false,
    controls: 0,
    blocked: false,
    silenced: false,
  }),
  api: (context): StoriesApi => {
    let runtime = runtimes.get(context.instance)
    if (!runtime) {
      runtime = createStoriesRuntime(context as never)
      runtimes.set(context.instance, runtime)
    }
    return runtime
  },
  slots: (slot) => ({
    root: slot({
      attrs: {
        role: 'group',
        'aria-roledescription': (_, options) =>
          text(getStoriesLabels(options.labels).roleDescription),
        'data-playing': (state) => on(isPlaying(state)),
        'data-paused': (state) => on(statusOf(state).paused),
        'data-held': (state) => on(state.held),
        'data-loading': (state) => on(state.rotation.loading),
        'data-muted': (state) => on(isMuted(state)),
      },
      on: { keydown: (event, part) => part.api.rootKeyDown(event, part.el) },
      bind: (el, part) => part.api.attachRoot(el as HTMLElement),
      state: (state) => ({
        playing: isPlaying(state),
        paused: statusOf(state).paused,
        held: state.held,
        loading: state.rotation.loading,
        muted: isMuted(state),
      }),
    }),
    progress: slot({ attrs: { 'aria-hidden': 'true' } }),
    progressSegment: slot({
      props: {
        index: /* @__PURE__ */ opt.number({
          required: true,
          doc: 'The index of the item the segment stands for, 0-based.',
        }),
      },
      attrs: {
        'data-active': (state, options, props) => on(isCurrent(state, options, props)),
        'data-complete': (state, options, props) => on(isComplete(state, options, props)),
        'data-index': (_, __, props) => String(props.index),
      },
      bind: (el, part) => part.api.attachSegment(el as HTMLElement, part),
      state: (state, options, props) => ({
        index: props.index,
        active: isCurrent(state, options, props),
        complete: isComplete(state, options, props),
      }),
    }),
    autoplayControl: slot({
      props: { nativeButton: nativeButton() },
      attrs: {
        'aria-controls': /* @__PURE__ */ ref('viewport'),
        'aria-label': (state, options) => {
          const labels = getStoriesLabels(options.labels)
          return text(isPlaying(state) ? labels.pause : labels.play)
        },
        'data-playing': (state) => on(isPlaying(state)),
      },
      press: ({ api }, event) => api.togglePlaying(event),
      bind: (_, part) => part.api.attachControl(),
      state: (state) => ({ playing: isPlaying(state) }),
    }),
    muteButton: slot({
      props: { nativeButton: nativeButton() },
      attrs: {
        'aria-label': (state, options) => {
          const labels = getStoriesLabels(options.labels)
          return text(isMuted(state) ? labels.unmute : labels.mute)
        },
        'data-muted': (state) => on(isMuted(state)),
      },
      press: ({ api }, event) => api.toggleMuted(event),
      state: (state) => ({ muted: isMuted(state) }),
    }),
    viewport: slot({
      attrs: {
        'aria-live': (state) => statusOf(state).ariaLive,
        'aria-atomic': 'false',
        style: NO_CALLOUT,
      },
      on: {
        pointerdown: (event, part) => part.api.pressStart(event, part.el),
        focusin: (event, part) => part.api.viewportFocus(getTarget(event)),
        // A window that loses the focus keeps its active element.
        focusout: (event, part) =>
          part.api.viewportFocus(event.relatedTarget ?? activeElement(ownerDocument(part.el))),
      },
      bind: (el, part) => part.api.attachViewport(el as HTMLElement),
    }),
    item: slot({
      props: {
        index: /* @__PURE__ */ opt.number({
          required: true,
          doc: 'The index of the item, 0-based.',
        }),
        duration: /* @__PURE__ */ opt.number({
          doc: "The time the item is shown, in milliseconds. Overrides the Root's. A video or audio ends\nafter it, or at its own end if that comes first.",
        }),
      },
      attrs: {
        role: 'group',
        'aria-label': (_, options, props) =>
          text(getStoriesItemName(options.labels, props.index, options.count)),
        hidden: (state, options, props) => on(!isCurrent(state, options, props)),
        'data-active': (state, options, props) => on(isCurrent(state, options, props)),
        'data-index': (_, __, props) => String(props.index),
      },
      bind: (el, part) => part.api.attachItem(el as HTMLElement, part),
      state: (state, options, props) => ({
        index: props.index,
        active: isCurrent(state, options, props),
      }),
    }),
    previous: slot(zone('previous')),
    next: slot(zone('next')),
  }),
})

/** The element each part renders as. */
export const storiesTags = {
  root: 'div',
  progress: 'div',
  progressSegment: 'div',
  autoplayControl: 'button',
  muteButton: 'button',
  viewport: 'div',
  item: 'div',
  previous: 'button',
  next: 'button',
} as const

/** The text of the docs data (`scripts/ui/docs/primitive.ts`): what the descriptors cannot hold. */
export const storiesDocs = {
  component: 'Stories',
  source: 'packages/ui-dom/src/stories.ts',
  parts: {
    Root: {
      slot: 'root',
      export: 'StoriesRoot',
      description:
        'Groups all parts of one group of stories and plays them. Name it with `aria-label` or\n`aria-labelledby`.\nRenders a `<div>` element.',
      options: true,
      props: {
        defaultValue: {
          description:
            'The index of the item shown when the component is initially rendered, such as the first one\nthat was not seen. Use when uncontrolled.',
        },
        onValueChange: {
          type: '((value: number, eventDetails: StoriesRootChangeEventDetails) => void)',
          description: 'Event handler called when the current item changes.',
        },
        defaultPlaying: {
          description:
            'Whether the items play when the component is initially rendered. Under\n`prefers-reduced-motion: reduce` they start stopped. Use when uncontrolled.',
        },
        onPlayingChange: {
          type: '((playing: boolean, eventDetails: StoriesRootPlayingChangeEventDetails) => void)',
          description:
            'Event handler called when playing starts or stops. A hold does not call it.',
        },
        defaultMuted: {
          description:
            'Whether the media is muted when the component is initially rendered. Browsers block media\nwith sound before the user has pressed something. Use when uncontrolled.',
        },
        onMutedChange: {
          type: '((muted: boolean, eventDetails: StoriesRootMutedChangeEventDetails) => void)',
          description:
            'Event handler called when the MuteButton is pressed, or when the browser blocked sound.',
        },
        onItemSeen: {
          type: '((index: number, eventDetails: StoriesRootItemSeenEventDetails) => void)',
        },
        onComplete: { type: '((eventDetails: StoriesRootCompleteEventDetails) => void)' },
        onStartReached: { type: '((eventDetails: StoriesRootStartReachedEventDetails) => void)' },
        labels: { type: 'Partial<StoriesLabels>' },
        actionsRef: { type: 'React.RefObject<StoriesRootActions | null>' },
      },
      attributes: {
        'data-playing': 'Present while the items play, held or not.',
        'data-paused':
          'Present while playing is held by a press, focus in the Viewport, loading, a hidden page or a\nRoot off the screen.',
        'data-held': 'Present while a press on the Viewport or a zone has become a hold.',
        'data-loading': "Present while the current item's images or media are not ready.",
        'data-muted': 'Present while the media is muted.',
      },
    },
    Progress: {
      slot: 'progress',
      export: 'StoriesProgress',
      description:
        "The row of ProgressSegments, hidden from assistive technology: each Item's name has the\nposition.\nRenders a `<div>` element.",
    },
    ProgressSegment: {
      slot: 'progressSegment',
      export: 'StoriesProgressSegment',
      description: 'The bar of one item.\nRenders a `<div>` element.',
      attributes: {
        'data-active': 'Present when its item is the current one.',
        'data-complete': 'Present when its item is before the current one.',
        'data-index': 'The index of the item, 0-based.',
      },
      cssVariables: {
        [STORIES_PROGRESS]: {
          description:
            'How much of the item has passed, from 0 to 1. On the segment of the current item only.',
          type: 'number',
        },
      },
    },
    AutoplayControl: {
      slot: 'autoplayControl',
      export: 'StoriesAutoplayControl',
      description:
        'Stops and starts the stories; named by what pressing it does. Render it first, so it is the\nfirst Tab stop.\nRenders a `<button>` element.',
      attributes: { 'data-playing': 'Present while the items play.' },
    },
    MuteButton: {
      slot: 'muteButton',
      export: 'StoriesMuteButton',
      description:
        'Turns the sound off and on; named by what pressing it does.\nRenders a `<button>` element.',
      attributes: { 'data-muted': 'Present while the media is muted.' },
    },
    Viewport: {
      slot: 'viewport',
      export: 'StoriesViewport',
      accepted: ['id'],
      description:
        'Holds the Items, and announces a new one while the stories do not play. Pressing and holding\nit pauses the current item.\nRenders a `<div>` element.',
    },
    Item: {
      slot: 'item',
      export: 'StoriesItem',
      description:
        'One item, named "Story 2 of 5"; `hidden` while it is not the current one. It lasts as long as\nthe first `video` or `audio` in it, else for `duration`.\nRenders a `<div>` element.',
      attributes: {
        'data-active': 'Present when it is the current item.',
        'data-index': 'The index of the item, 0-based.',
      },
    },
    Previous: {
      slot: 'previous',
      export: 'StoriesPrevious',
      description:
        'The zone that goes to the previous item, or starts the first one over. Pressing and holding it\npauses the current item instead. Render it beside the Viewport, not around content.\nRenders a `<button>` element.',
    },
    Next: {
      slot: 'next',
      export: 'StoriesNext',
      description:
        'The zone that goes to the next item. Pressing and holding it pauses the current item instead.\nRender it beside the Viewport, not around content.\nRenders a `<button>` element.',
    },
  },
}

/** The values the server HTML state space renders (`scripts/ui/ssr-html/ssr-html-derive.ts`). */
export const storiesSamples = {
  value: [0, 2],
  defaultValue: [undefined, 2],
}

export const storiesTree: PartTree = {
  component: 'Stories',
  root: {
    part: 'Root',
    options: true,
    props: { count: 3, 'aria-label': 'Lisbon' },
    bind: { value: 'value' },
    handlers: { onValueChange: 'value?' },
    children: [
      {
        part: 'Progress',
        children: [
          { part: 'ProgressSegment', props: { index: 0 } },
          { part: 'ProgressSegment', props: { index: 1 } },
          { part: 'ProgressSegment', props: { index: 2 } },
        ],
      },
      { part: 'AutoplayControl' },
      { part: 'MuteButton' },
      {
        part: 'Viewport',
        children: [
          { part: 'Item', props: { index: 0 }, children: ['A'] },
          { part: 'Item', props: { index: 1 }, children: ['B'] },
          { part: 'Item', props: { index: 2 }, children: ['C'] },
        ],
      },
      { part: 'Previous' },
      { part: 'Next' },
    ],
  },
}
