import {
  isComposingKeyEvent,
  ALPHABET_INDEX_DEFAULTS,
  ALPHABET_INDEX_ITEM_CENTER,
  REASONS,
  getAlphabetIndexItemAt,
  getAlphabetIndexLabels,
  getAlphabetIndexSectionWarning,
  resolveAlphabetIndexItem,
} from '@hamur/ui-core'
import type { AlphabetIndexLabels } from '@hamur/ui-core'
import { defineOptions, definePrimitive, opt, pressable } from '@hamur/ui-core/primitive/index'
import type {
  AnyInstance,
  Behavior,
  ChangeDetails,
  Context,
  Keyed,
  PartContext,
  PartTree,
  ResolvedOptions,
} from '@hamur/ui-core/primitive/index'
import { addEventListener } from '@hamur/ui-utils/addEventListener'
import { ownerDocument, ownerWindow } from '@hamur/ui-utils/owner'
import { activeElement, getTarget } from '@hamur/ui-utils/shadowDom'
import { warn } from '@hamur/ui-utils/warn'
import { trackActiveSection } from './active-section'
import type { ActiveSectionTarget, ActiveSectionTracker } from './active-section'
import { isVirtualClick, isVirtualPointerEvent, stopEvent } from './popups/event'
import { Frame, Timeout } from './popups/timeout'
import { rovingFocusRoot, rovingFocusSlots } from './roving-focus'
import type { RovingFocusRootApi, RovingFocusSlotsApi } from './roving-focus'
import { focusWithTabIndex } from './temporary-focus'
import { watchVirtualizers } from './virtualizer-host'
import type { VirtualizerHandle } from './virtualizer-host'

export type AlphabetIndexChangeReason =
  | typeof REASONS.scroll
  | typeof REASONS.itemPress
  | typeof REASONS.keyboard
  | typeof REASONS.scrub
  | typeof REASONS.imperativeAction

export type AlphabetIndexChangeDetails = ChangeDetails<AlphabetIndexChangeReason>

export interface AlphabetIndexActions {
  /** Scrolls to the Section with this value, without moving focus. */
  scrollToSection(value: string): void
}

type ActionsRef =
  | { current: AlphabetIndexActions | null }
  | ((actions: AlphabetIndexActions | null) => void)
  | null
  | undefined

const alphabetIndexOptions = /* @__PURE__ */ defineOptions({
  value: /* @__PURE__ */ opt.value<string | null, AlphabetIndexChangeReason>({
    controlled: true,
    default: ALPHABET_INDEX_DEFAULTS.value,
    reasons: [
      REASONS.scroll,
      REASONS.itemPress,
      REASONS.keyboard,
      REASONS.scrub,
      REASONS.imperativeAction,
    ],
    doc: 'The value of the active Section, or `null` for none. It marks the Item and the Section, and never\nscrolls. The server marks the default one.',
  }),
  actionsRef: /* @__PURE__ */ opt.value<ActionsRef>({
    doc: 'A ref to imperative actions: `scrollToSection(value)`.',
  }),
  labels: /* @__PURE__ */ opt.value<Partial<AlphabetIndexLabels>>({
    doc: 'The texts of the index: `list`, the name of the List when it has no `aria-label` or\n`aria-labelledby` ("Alphabetical index").',
  }),
})

export type AlphabetIndexOptions = ResolvedOptions<typeof alphabetIndexOptions>

export interface AlphabetIndexView {
  readonly value: string | null
  /** The letter the pointer that is down on the List has arrived at. */
  readonly scrubbed: string | null
  /** What the Bubble shows; kept while its exit runs. */
  readonly bubble: { readonly value: string; readonly center: number } | null
  readonly disabledIndices: number[] | undefined
  readonly tabStop: Keyed<unknown>
  /**
   * The Item that holds the tab stop until the List is bound: the first enabled one rendered from the
   * active letter on.
   */
  readonly initial: { stop: string | undefined; isReached: boolean }
}

interface AlphabetIndexItemProps {
  readonly value: string
  readonly disabled?: boolean | undefined
}

export interface AlphabetIndexApi extends RovingFocusRootApi, RovingFocusSlotsApi {
  attachRoot(element: Element): () => void
  attachSection(
    element: Element,
    part: PartContext<any, any, any, { readonly value: string }>,
  ): () => void
  attachList(): () => void
  /** A pointer went down on the List: a tap, or the start of a scrub. */
  startPress(event: PointerEvent, list: HTMLElement): void
  /** An Item got the focus: the tab stop stays with the Items from now on. */
  focusItem(): void
  /** A key went down or up on an Item: Enter and Space click it next. */
  keyItem(event: KeyboardEvent, element: Element): void
  /** A click on an Item, by a pointer, a key or assistive technology. */
  pressItem(event: MouseEvent, element: Element, props: AlphabetIndexItemProps): void
}

interface AlphabetIndexPress {
  readonly pointerId: number
  /** The letter arrived at last. */
  value: string
  isScrubbing: boolean
  end(): void
}

interface AlphabetIndexRuntime {
  readonly sections: Map<Element, string>
  readonly checks: Timeout
  readonly focusFrame: Frame
  tracker: ActiveSectionTracker<AlphabetIndexChangeReason> | undefined
  handles: readonly VirtualizerHandle[]
  press: AlphabetIndexPress | undefined
  /** The pointers that went down on the List, whose clicks are not acted on. */
  readonly pressed: Set<number>
  /** The pointer events before the next click came from assistive technology. */
  isPressVirtual: boolean
  /** The next click is a key's. */
  isKeyPress: boolean
  isItemFocused: boolean
  syncItems: (() => void) | undefined
}

/** The ms after which a letter that still has no section is reported: sections can mount late. */
const MISSING_TIMEOUT = 1000
/** The frames a renderer gets to draw a virtualized group before its focus is given up. */
const FOCUS_FRAMES = 10

const on = (flag: unknown) => (flag ? '' : undefined)

const runtimes = new WeakMap<AnyInstance, AlphabetIndexRuntime>()
/** The sections and the tracker of a Root, kept across a rebuilt api (StrictMode). */
function runtimeOf(instance: AnyInstance) {
  let runtime = runtimes.get(instance)
  if (!runtime) {
    runtime = {
      sections: new Map(),
      checks: new Timeout(),
      focusFrame: new Frame(),
      tracker: undefined,
      handles: [],
      press: undefined,
      pressed: new Set(),
      isPressVirtual: false,
      isKeyPress: false,
      isItemFocused: false,
      syncItems: undefined,
    }
    runtimes.set(instance, runtime)
  }
  return runtime
}

const setRef = (ref: ActionsRef, value: AlphabetIndexActions | null) => {
  if (typeof ref === 'function') ref(value)
  else if (ref) ref.current = value
}

function createApi(
  context: Context<typeof alphabetIndexOptions, {}>,
): Omit<AlphabetIndexApi, keyof RovingFocusRootApi | keyof RovingFocusSlotsApi> {
  const { instance } = context
  const runtime = runtimeOf(instance)
  const { sections, checks, focusFrame } = runtime
  const state = context.state as unknown as AlphabetIndexView
  const set = context.set as (key: string, value: unknown) => void
  const getRoving = () => (instance.api as AlphabetIndexApi).roving

  const getItems = () => {
    const { elements, map } = getRoving()
    return elements.flatMap((element) => {
      const item = element && (map.get(element) as unknown as AlphabetIndexItemProps | undefined)
      return item ? [{ element, value: item.value, isDisabled: Boolean(item.disabled) }] : []
    })
  }

  /** In the order of the page: a renderer can bind them in another. */
  const getSections = () =>
    Array.from(sections).sort(([a], [b]) =>
      a.compareDocumentPosition(b) & ownerWindow(a).Node.DOCUMENT_POSITION_FOLLOWING ? -1 : 1,
    )

  const getTargets = () => {
    const targets = new Map<string, ActiveSectionTarget>()
    const add = (target: ActiveSectionTarget) => {
      if (!targets.has(target.id)) targets.set(target.id, target)
    }
    for (const [element, id] of getSections()) add({ id, element })
    for (const handle of runtime.handles) {
      const scroller = handle.getScrollElement()
      for (const { key: id, offset } of handle.readGroups()) {
        const element = offset === undefined ? handle.getGroupElement(id) : scroller
        if (!element) continue
        if (offset === undefined) add({ id, element })
        else {
          add({
            id,
            element,
            offset,
            scrollTo: (paddingStart) => handle.scrollToGroup(id, { paddingStart }),
          })
        }
      }
    }
    return Array.from(targets.values())
  }

  const getSectionElement = (value: string) => {
    for (const [element, id] of getSections()) if (id === value) return element as HTMLElement
    for (const handle of runtime.handles) {
      const element = handle.getGroupElement(value)
      if (element) return element
    }
    return null
  }

  const focusSection = (value: string, trigger: Element) => {
    const doc = ownerDocument(trigger)
    const focused = activeElement(doc)
    let frames = 0
    const focus = () => {
      if (activeElement(doc) !== focused) return
      const element = getSectionElement(value)
      if (element) focusWithTabIndex(element)
      else if (frames < FOCUS_FRAMES) {
        frames += 1
        focusFrame.request(focus)
      }
    }
    focus()
  }

  /** Whether the click is of a pointer that went down on the List: its release was acted on. */
  const takePress = (event: MouseEvent) => {
    const { pressed } = runtime
    const { pointerId } = event as Partial<PointerEvent>
    if (pointerId !== undefined) return pressed.delete(pointerId)
    // A browser whose `click` is a `MouseEvent` does not tell whose it is.
    const isPressed = pressed.size > 0
    pressed.clear()
    return isPressed
  }

  const jump = (
    value: string,
    reason: AlphabetIndexChangeReason,
    event?: Event,
    trigger?: Element,
  ) => {
    focusFrame.cancel()
    return runtime.tracker?.jump(value, { reason, event, trigger }) ?? false
  }

  const check = () => {
    if (process.env.NODE_ENV === 'production') return
    checks.start(MISSING_TIMEOUT, () => {
      const found = new Set(getTargets().map((target) => target.id))
      for (const { value, isDisabled } of getItems()) {
        if (!isDisabled && !found.has(value)) warn(getAlphabetIndexSectionWarning(value))
      }
    })
  }

  /** Until an Item had the focus, the tab stop is the active letter's. */
  const syncStop = () => {
    if (runtime.isItemFocused) return
    const index = getItems().findIndex((item) => item.value === state.value && !item.isDisabled)
    const roving = getRoving()
    if (index !== -1 && index !== roving.highlightedIndex) roving.highlight(index)
  }

  return {
    attachRoot(element) {
      const tracker = trackActiveSection<AlphabetIndexChangeReason>(element as HTMLElement, {
        ownsTargets: true,
        getTargets,
        onChange(value, { reason, event, trigger }) {
          if (value === state.value) return
          context.change('value', value, {
            reason: reason === REASONS.initial ? REASONS.scroll : reason,
            event,
            trigger,
          })
        },
      })
      runtime.tracker = tracker
      // In a frame: some renderers bind the Sections after the Root.
      tracker.refreshSoon()

      let keyStops: (() => void)[] = []
      const stopKeys = () => {
        for (const stop of keyStops.splice(0)) stop()
      }
      const stopVirtualizers = watchVirtualizers(element, (handles) => {
        stopKeys()
        runtime.handles = handles
        keyStops = handles.map((handle) => handle.subscribeKeys(() => tracker.refreshSoon()))
        tracker.refreshSoon()
      })

      const actions: AlphabetIndexActions = {
        scrollToSection: (value) => void jump(value, REASONS.imperativeAction),
      }
      let ref: ActionsRef = context.options.actionsRef
      setRef(ref, actions)
      const stopWatch = instance.watch((reader) => {
        const next = (instance.view(reader).options as AlphabetIndexOptions).actionsRef
        if (next === ref) return
        setRef(ref, null)
        ref = next
        setRef(ref, actions)
      })
      return () => {
        stopWatch()
        setRef(ref, null)
        stopVirtualizers()
        stopKeys()
        runtime.handles = []
        focusFrame.cancel()
        tracker.dispose()
        if (runtime.tracker === tracker) runtime.tracker = undefined
      }
    },

    attachSection(element, part) {
      const sync = () => {
        if (sections.get(element) === part.props.value) return
        sections.set(element, part.props.value)
        runtime.tracker?.refreshSoon()
      }
      sync()
      const stop = part.watchProps?.(sync)
      return () => {
        stop?.()
        sections.delete(element)
        runtime.tracker?.refreshSoon()
      }
    },

    attachList() {
      runtime.syncItems = () => {
        const next = getItems().flatMap(({ isDisabled }, index) => (isDisabled ? [index] : []))
        const last = state.disabledIndices
        if (last?.length === next.length && last.every((value, at) => value === next[at])) return
        set('disabledIndices', next)
      }
      const stops = [
        getRoving().subscribe(() => {
          syncStop()
          check()
        }),
        instance.watch((reader) => {
          void (instance.view(reader).state as unknown as AlphabetIndexView).value
          syncStop()
        }),
      ]
      check()
      return () => {
        for (const stop of stops) stop()
        checks.clear()
        runtime.press?.end()
        runtime.syncItems = undefined
        runtime.isItemFocused = false
      }
    },

    startPress(event, list) {
      if (event.button !== 0) return
      const { tracker, pressed } = runtime
      runtime.isKeyPress = false
      runtime.isPressVirtual = isVirtualPointerEvent(event)
      if (runtime.isPressVirtual) return
      if (!runtime.press) pressed.clear()
      pressed.add(event.pointerId)
      if (runtime.press || event.isPrimary === false || !tracker) return

      const findItem = ({ clientY }: PointerEvent) => {
        const items = getItems()
        const index = getAlphabetIndexItemAt(
          clientY,
          items.map((item) => item.element.getBoundingClientRect()),
        )
        const found = resolveAlphabetIndexItem(
          index,
          items.map((item) => item.isDisabled),
        )
        return items[found]
      }
      const show = ({ element, value }: { element: HTMLElement; value: string }) => {
        const listRect = list.getBoundingClientRect()
        const rect = element.getBoundingClientRect()
        const scale = (list.offsetHeight && listRect.height / list.offsetHeight) || 1
        const center = (rect.top + rect.height / 2 - listRect.top) / scale
        set('bubble', { value, center })
        set('scrubbed', value)
      }

      const first = findItem(event)
      if (!first) return
      focusFrame.cancel()
      const virtual = runtime.handles.find((handle) => handle.enabled && handle.readGroups().length)
      const restore = tracker.save(virtual?.savePosition())
      const doc = ownerDocument(list)
      const stops: (() => void)[] = []
      const press: AlphabetIndexPress = {
        pointerId: event.pointerId,
        value: first.value,
        isScrubbing: false,
        end() {
          for (const stop of stops.splice(0)) stop()
          if (list.hasPointerCapture?.(press.pointerId)) list.releasePointerCapture(press.pointerId)
          runtime.press = undefined
          set('scrubbed', null)
        },
      }
      const isOwn = (other: PointerEvent) => other.pointerId === press.pointerId
      const cancel = (cause: Event) => {
        press.end()
        if (press.isScrubbing) restore({ reason: REASONS.scrub, event: cause })
      }
      const batched =
        <E extends Event>(handle: (event: E) => void) =>
        (each: Event) =>
          instance.batch(() => handle(each as E))

      stops.push(
        addEventListener(
          doc,
          'pointermove',
          batched<PointerEvent>((move) => {
            if (!isOwn(move)) return
            const item = findItem(move)
            if (!item || item.value === press.value) return
            if (!press.isScrubbing) {
              press.isScrubbing = true
              try {
                list.setPointerCapture(press.pointerId)
              } catch {
                // A synthetic pointer has no active pointer to capture.
              }
            }
            press.value = item.value
            show(item)
            jump(item.value, REASONS.scrub, move, item.element)
          }),
        ),
        addEventListener(
          doc,
          'pointerup',
          batched<PointerEvent>((up) => {
            if (!isOwn(up)) return
            press.end()
            if (press.isScrubbing) return
            const item = getItems().find((each) => each.value === press.value)
            jump(press.value, REASONS.itemPress, up, item?.element)
          }),
        ),
        addEventListener(
          doc,
          'pointercancel',
          batched<PointerEvent>((stop) => {
            if (isOwn(stop)) cancel(stop)
          }),
        ),
        addEventListener(
          list,
          'lostpointercapture',
          batched<PointerEvent>((lost) => {
            // The capture a touch gives its Item is lost too, and tells it through the List.
            if (isOwn(lost) && getTarget(lost) === list) cancel(lost)
          }),
        ),
        addEventListener(
          doc,
          'keydown',
          batched<KeyboardEvent>((key) => {
            const isComposing = isComposingKeyEvent(key)
            if (key.key !== 'Escape' || key.defaultPrevented || isComposing) return
            stopEvent(key)
            cancel(key)
          }),
          { capture: true },
        ),
      )
      runtime.press = press
      show(first)
    },

    focusItem() {
      runtime.isItemFocused = true
    },

    keyItem({ type, key, target }, element) {
      const isPress = type === 'keydown' && (key === 'Enter' || key === ' ')
      runtime.isKeyPress = isPress && target === element
    },

    pressItem(event, element, { value, disabled }) {
      const isKey = runtime.isKeyPress
      const isVirtual = isKey || runtime.isPressVirtual || isVirtualClick(event)
      runtime.isKeyPress = false
      runtime.isPressVirtual = false
      if (disabled || (!isVirtual && takePress(event))) return
      const reason = isKey ? REASONS.keyboard : REASONS.itemPress
      if (jump(value, reason, event, element) && isVirtual) focusSection(value, element)
    },
  }
}

const isActive = (state: { value: string | null }, props: { value: string }) =>
  state.value === props.value

const apiOf = (part: { readonly api: unknown }) => part.api as AlphabetIndexApi

/**
 * Before the roving focus, which moves the tab stop on `focus`, and `pressable`, which clicks the
 * Item in its own `keydown` for Space.
 */
const itemInput: Behavior = {
  name: 'alphabetIndexItemInput',
  slots: {
    item: {
      on: {
        focus: (_: Event, part: PartContext) => apiOf(part).focusItem(),
        keydown: (event: KeyboardEvent, part: PartContext) => apiOf(part).keyItem(event, part.el),
        keyup: (event: KeyboardEvent, part: PartContext) => apiOf(part).keyItem(event, part.el),
      },
    },
  },
}

/** One Item of `initial` holds the tab stop until the List has its own. */
function isTabStop(state: AlphabetIndexView, { value, disabled }: AlphabetIndexItemProps): boolean {
  const { tabStop, initial } = state
  if (!tabStop.is(undefined)) return tabStop.is(value)
  if (state.value === null || state.value === value) initial.isReached = true
  if (initial.isReached && !disabled) initial.stop ??= value
  return initial.stop === value
}

const viewOf = (state: unknown) => state as AlphabetIndexView

const labelProps = {
  'aria-label': /* @__PURE__ */ opt.string({ internal: true }),
  'aria-labelledby': /* @__PURE__ */ opt.string({ internal: true }),
}

/**
 * AlphabetIndex as a primitive: a vertical toolbar of letters beside a list in Sections. While
 * bound, the Root keeps `value` at the Section the reader is in (`trackActiveSection`), or at the
 * group of a `Virtualizer` inside it. An Item scrolls to its Section at once, on the release of a
 * tap, live once the pointer reaches another letter, or by key, which moves focus there too. The
 * Bubble is present while a pointer is down on the List.
 */
export const alphabetIndexPrimitive = /* @__PURE__ */ definePrimitive({
  name: 'alphabet-index',
  options: alphabetIndexOptions,
  uses: [
    itemInput,
    /* @__PURE__ */ rovingFocusRoot({
      slot: 'list',
      params: (state: AlphabetIndexView, _: AlphabetIndexOptions, instance) => ({
        orientation: 'vertical',
        loopFocus: false,
        enableHomeAndEndKeys: true,
        typeahead: true,
        restartsTypeahead: true,
        disabledIndices: state.disabledIndices,
        onMapChange: () => runtimeOf(instance).syncItems?.(),
      }),
    }),
    /* @__PURE__ */ rovingFocusSlots({
      slots: ['item'],
      key: (_: AlphabetIndexView, __: AlphabetIndexOptions, props: AlphabetIndexItemProps) =>
        props.value,
      metadata: (
        _: AlphabetIndexView,
        __: AlphabetIndexOptions,
        props: AlphabetIndexItemProps,
      ) => ({
        value: props.value,
        disabled: Boolean(props.disabled),
      }),
    }),
    /* @__PURE__ */ pressable({
      slot: 'item',
      disabled: (_: unknown, __: unknown, props: AlphabetIndexItemProps) => Boolean(props.disabled),
      native: () => true,
      focusableWhenDisabled: () => true,
      composite: () => true,
    }),
  ],
  state: () => ({
    scrubbed: null as string | null,
    bubble: null as AlphabetIndexView['bubble'],
    disabledIndices: undefined as number[] | undefined,
    initial: { stop: undefined, isReached: false } as AlphabetIndexView['initial'],
  }),
  api: (context) => createApi(context as never),
  slots: (slot) => ({
    root: slot({
      attrs: { 'data-scrubbing': (state) => on(state.scrubbed !== null) },
      bind: (el, part) => part.api.attachRoot(el),
      state: (state) => ({ value: state.value, scrubbing: state.scrubbed !== null }),
    }),
    section: slot({
      props: {
        value: /* @__PURE__ */ opt.string({
          required: true,
          doc: 'The letter of the section: the `value` of its Item.',
        }),
      },
      attrs: { 'data-active': (state, _, props) => on(isActive(state, props)) },
      bind: (el, part) => part.api.attachSection(el, part),
      state: (state, _, props) => ({ active: isActive(state, props) }),
    }),
    list: slot({
      props: labelProps,
      attrs: {
        role: 'toolbar',
        'aria-orientation': 'vertical',
        'aria-label': (_, options, props) =>
          props['aria-label'] ??
          (props['aria-labelledby'] != null
            ? undefined
            : getAlphabetIndexLabels(options.labels).list),
        'aria-labelledby': (_, __, props) => props['aria-labelledby'],
        'data-scrubbing': (state) => on(state.scrubbed !== null),
      },
      on: {
        pointerdown: (event, part) =>
          part.api.startPress(event as PointerEvent, part.el as HTMLElement),
        // A press moves no focus.
        mousedown: (event) => event.preventDefault(),
      },
      bind: (_, part) => part.api.attachList(),
      state: (state) => ({ scrubbing: state.scrubbed !== null }),
    }),
    item: slot({
      props: {
        value: /* @__PURE__ */ opt.string({
          required: true,
          doc: 'The letter: the `value` of the Section it scrolls to.',
        }),
        disabled: /* @__PURE__ */ opt.boolean({
          default: false,
          doc: 'Whether no name is under the letter. The arrow keys skip it, and a pointer on it goes to the next\nenabled letter.',
        }),
      },
      attrs: {
        tabindex: (state, _, props) => (isTabStop(viewOf(state), props) ? '0' : '-1'),
        'aria-current': (state, _, props) => (isActive(state, props) ? 'true' : undefined),
        'aria-disabled': (_, __, props) => (props.disabled ? 'true' : undefined),
        'data-active': (state, _, props) => on(isActive(state, props)),
        'data-disabled': (_, __, props) => on(props.disabled),
      },
      press: (part, event) => part.api.pressItem(event as MouseEvent, part.el, part.props),
      state: (state, _, props) => ({
        active: isActive(state, props),
        disabled: Boolean(props.disabled),
      }),
    }),
    bubble: slot({
      attrs: {
        'aria-hidden': 'true',
        'data-open': (state) => on(state.scrubbed !== null),
        'data-closed': (state) => on(state.scrubbed === null),
        style: (state) =>
          state.bubble ? `${ALPHABET_INDEX_ITEM_CENTER}: ${state.bubble.center}px;` : undefined,
      },
      present: (state) => state.scrubbed !== null,
      state: (state) => ({ open: state.scrubbed !== null, value: state.bubble?.value ?? null }),
    }),
  }),
})

/** The element each part renders as (`scripts/ui/gen-parts.ts`). */
export const alphabetIndexTags = {
  root: 'div',
  section: 'div',
  list: 'div',
  item: 'button',
  bubble: 'div',
} as const

const SCRUBBING = { 'data-scrubbing': 'Present while a pointer is down on the List.' }

/** The text of the docs data (`scripts/ui/docs/primitive.ts`): what the descriptors cannot hold. */
export const alphabetIndexDocs = {
  component: 'AlphabetIndex',
  source: 'packages/ui-dom/src/alphabet-index.ts',
  parts: {
    Root: {
      slot: 'root',
      export: 'AlphabetIndexRoot',
      description:
        'Groups the Sections of a list and the strip of letters beside it, and follows the scroll. A grouped\n`Virtualizer` inside it, its group keys the letters, takes the place of the Sections.\nRenders a `<div>` element.',
      options: true,
      props: {
        actionsRef: { type: 'React.RefObject<AlphabetIndexRootActions | null>' },
        labels: { type: 'Partial<AlphabetIndexLabels>' },
      },
      attributes: SCRUBBING,
    },
    Section: {
      slot: 'section',
      export: 'AlphabetIndexSection',
      description:
        'The heading and the names under one letter. A letter pressed with the keyboard moves focus here.\nRenders a `<div>` element.',
      attributes: { 'data-active': 'Present when the reader is in this section.' },
    },
    List: {
      slot: 'list',
      export: 'AlphabetIndexList',
      description:
        'The strip of letters: a vertical toolbar with one tab stop. A pointer that slides over it scrolls to\neach letter it reaches. Renders a `<div>` element.',
      attributes: SCRUBBING,
    },
    Item: {
      slot: 'item',
      export: 'AlphabetIndexItem',
      description:
        'A letter. It scrolls to its Section, and is `aria-current` while the reader is there.\nRenders a `<button>` element.',
      attributes: {
        'data-active': 'Present when the reader is in the section of the letter.',
        'data-disabled': 'Present when no name is under the letter.',
      },
    },
    Bubble: {
      slot: 'bubble',
      export: 'AlphabetIndexBubble',
      helper: ['data-starting-style', 'data-ending-style'],
      description:
        'The letter under the pointer, shown while it is down on the List and hidden from assistive\ntechnology. Its text is the `value` of the letter unless it has children.\nRenders a `<div>` element.',
      attributes: {
        'data-open': 'Present while a pointer is down on the List.',
        'data-closed': 'Present while the bubble leaves.',
        'data-starting-style': 'Present when the bubble is animating in.',
        'data-ending-style': 'Present when the bubble is animating out.',
      },
      cssVariables: {
        [ALPHABET_INDEX_ITEM_CENTER]: {
          type: 'length',
          description: "The distance from the List's top to the middle of the letter.",
        },
      },
    },
  },
}

/** The values the server HTML state space renders (`scripts/ui/ssr-html/ssr-html-derive.ts`). */
export const alphabetIndexSamples = {
  value: [null, 'C'],
  defaultValue: [undefined, 'A'],
  labels: [undefined, { list: 'Contacts index' }],
}

const section = (value: string, name: string) => ({
  part: 'Section',
  props: { value },
  children: [name],
})

export const alphabetIndexTree: PartTree = {
  component: 'AlphabetIndex',
  root: {
    part: 'Root',
    options: true,
    children: [
      section('A', 'Ada'),
      section('C', 'Cem'),
      {
        part: 'List',
        children: [
          { part: 'Item', props: { value: 'A' }, children: ['A'] },
          { part: 'Item', props: { value: 'B', disabled: true }, children: ['B'] },
          { part: 'Item', props: { value: 'C' }, children: ['C'] },
        ],
      },
      { part: 'Bubble' },
    ],
  },
}
