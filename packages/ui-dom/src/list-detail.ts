import {
  LIST_DETAIL_PANES_WARNING,
  REASONS,
  createChangeEventDetails,
  getListDetailActivationDirection,
  getListDetailFocusMove,
  getListDetailStacked,
  getListDetailView,
  isModifiedClick,
} from '@hamur/ui-core'
import type {
  ListDetailBackState,
  ListDetailDetailState,
  ListDetailItemState,
  ListDetailListState,
  ListDetailPane,
  ListDetailRootState,
  ListDetailStackedChangeEventDetails,
  ListDetailStackedChangeReason,
  ListDetailValueChangeReason,
} from '@hamur/ui-core'
import {
  defineOptions,
  definePrimitive,
  opt,
  ref,
  warnOnButtonMismatch,
} from '@hamur/ui-core/primitive/index'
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
import { resolveFocusOption } from './popups/focusScope'
import type { FocusOption } from './popups/focusScope'
import { Frame, Timeout } from './popups/timeout'
import { isPageScroller } from './scroll-direction'
import { getComposedParent } from './surface-press'
import { focusWithTabIndex, isFocused } from './temporary-focus'

const listDetailOptions = /* @__PURE__ */ defineOptions({
  value: {
    .../* @__PURE__ */ opt.value<string | null, ListDetailValueChangeReason>({
      controlled: true,
      default: null,
      reasons: [REASONS.itemPress, REASONS.closePress],
      doc: 'The open item, `null` with none. Stacked, it decides the pane that is shown. Use when\ncontrolled, with the id of the route for a URL per item.',
    }),
    kind: 'string' as const,
    nullable: true,
  },
  onStackedChange: /* @__PURE__ */ opt.callback<
    (stacked: boolean, eventDetails: ListDetailStackedChangeEventDetails) => void
  >({
    doc: 'Event handler called when your CSS starts or stops showing one pane at a time, and after\nmounting stacked.',
  }),
  initialFocus: /* @__PURE__ */ opt.value<FocusOption>({
    doc: 'Determines the element to focus when a stacked detail is shown: the Title by default, else\nthe Detail. `false` leaves the focus to you.',
  }),
  finalFocus: /* @__PURE__ */ opt.value<FocusOption>({
    doc: 'Determines the element to focus when the list is shown again: the Item that was open by\ndefault, else the last focused element of the List, else the List. Use it for a deleted item or a\nvirtualized list. `false` leaves the focus to you.',
  }),
})

export type ListDetailOptions = ResolvedOptions<typeof listDetailOptions>

export interface ListDetailView {
  readonly value: string | null
  readonly stacked: boolean
  /** Whether the layout has been observed: before that no part knows if the panes are stacked. */
  readonly measured: boolean
  readonly changed: boolean
  /** The value of the first render, so the first change is known in the render that shows it. */
  readonly initial: string | null
  readonly titled: boolean
  /** Whether the Detail's element can have a name. */
  readonly nameable: boolean
}

export interface ListDetailApi {
  /** The Root's element (its `bind`): what is painted, the focus and the scroll. */
  attachRoot(element: HTMLElement, watchProps?: (fn: () => void) => () => void): () => void
  attachPane(pane: ListDetailPane, element: HTMLElement): () => void
  attachTitle(element: HTMLElement): () => void
  attachItem(element: HTMLElement, part: PartContext): () => void
  attachBack(element: HTMLElement): () => void
}

interface Place {
  readonly element: HTMLElement
  readonly pane: ListDetailPane | 'root'
  /** Whether a press put it here: Safari gives a pressed button no focus. */
  readonly pressed: boolean
}

interface Position {
  readonly top: number
  readonly left: number
}

const NAMEABLE = /^(?:article|aside|form|main|nav|section)$/i

const PRESSABLE = 'a[href], button, input, summary'

/** Whether the pane is playing its exit: `transition-behavior: allow-discrete` paints it until then. */
const isLeaving = (element: HTMLElement) =>
  (element.getAnimations?.() ?? []).some((animation) => {
    if ((animation as Partial<CSSTransition>).transitionProperty !== 'display') return false
    const keyframes = (animation.effect as KeyframeEffect | null)?.getKeyframes()
    return keyframes?.at(-1)?.display === 'none'
  })

const isRendered = (element: Element) => element.getClientRects().length > 0

/** Whether the element can keep the focus: a hidden or `inert` one loses it. */
const isReachable = (element: Element) => isRendered(element) && !closest(element, '[inert]')

const readPosition = (element: Element): Position => ({
  top: element.scrollTop,
  left: element.scrollLeft,
})

function scrollToPosition(element: Element, { top, left }: Position) {
  // WebKit ignores a call with both when one of them stays as it is.
  if (element.scrollTop !== top) element.scrollTo({ top, behavior: 'instant' })
  if (element.scrollLeft !== left) element.scrollTo({ left, behavior: 'instant' })
}

/** The elements around the Root, the page's scroller last. */
function getAncestors(root: Element) {
  const ancestors: Element[] = []
  for (let node = getComposedParent(root); node; node = getComposedParent(node)) {
    ancestors.push(node)
  }
  return ancestors
}

function createListDetailRuntime(context: {
  instance: AnyInstance
  state: object
  options: object
  set(key: string, value: unknown): void
}): ListDetailApi {
  const { instance } = context
  const state = context.state as ListDetailView
  const options = context.options as ListDetailOptions
  let root: HTMLElement | null = null
  let title: HTMLElement | null = null
  const panes: Record<ListDetailPane, HTMLElement | null> = { list: null, detail: null }
  const items = new Map<HTMLElement, PartContext>()
  const backs = new Set<HTMLElement>()
  let observer: ResizeObserver | undefined
  const checks = new Timeout()
  const frame = new Frame()

  /** The value the panes were last synced with. */
  let settled = state.value
  /** Where focus was when the value changed, before a renderer patched it. */
  let before: Place | null | undefined
  let place: Place | null = null
  let lastInList: HTMLElement | null = null
  /** What the component focused in the Detail. */
  let entered: HTMLElement | null = null
  let opened = state.value
  let isListShown = false
  /** The panes that are `inert` by this component. */
  const exiting = new Set<HTMLElement>()
  const positions = new Map<Element, Position>()

  const getActive = () => {
    const doc = ownerDocument(root)
    const active = activeElement(doc) as HTMLElement | null
    return active === doc.body || active === doc.documentElement ? null : active
  }

  const isInBack = (element: Element) => Array.from(backs).some((back) => contains(back, element))

  const getPane = (element: Element) => {
    if (contains(panes.list, element)) return 'list'
    if (contains(panes.detail, element) || isInBack(element)) return 'detail'
    return contains(root, element) ? 'root' : null
  }

  const getPlace = (element: HTMLElement, pressed: boolean): Place | null => {
    const pane = getPane(element)
    return pane && { element, pane, pressed }
  }

  /** Where the reader is: a blur that left its element in the page is one they made. */
  const readPlace = () => {
    const active = getActive()
    if (active) return getPlace(active, false)
    return place && (place.pressed || !isReachable(place.element)) ? place : null
  }

  /** Forgets the place after a blur, unless its element was hidden or removed with the focus. */
  const checkBlur = () => {
    const left = place
    queueMicrotask(() => {
      if (left && place === left && !getActive() && isReachable(left.element)) place = null
    })
  }

  const readPainted = () => {
    const { list, detail } = panes
    if (!root || !list || !detail) return null
    const isPainted = (element: HTMLElement) => isRendered(element) && !isLeaving(element)
    return { root: isRendered(root), list: isPainted(list), detail: isPainted(detail) }
  }

  const releaseExit = (element: HTMLElement) => {
    if (exiting.delete(element)) element.removeAttribute('inert')
  }

  /** A pane that plays its exit is out of reach, as it is once hidden. */
  const syncExit = (element: HTMLElement) => {
    if (!isRendered(element) || !isLeaving(element)) {
      releaseExit(element)
    } else if (!element.hasAttribute('inert')) {
      exiting.add(element)
      element.setAttribute('inert', '')
    }
  }

  const focusFirst = (targets: (HTMLElement | null)[]) =>
    targets.find((element) => element?.isConnected && focusWithTabIndex(element)) ?? null

  const reveal = (element: HTMLElement | null) =>
    element?.scrollIntoView?.({ block: 'nearest', inline: 'nearest' })

  const enterDetail = () => {
    const target = resolveFocusOption(options.initialFocus ?? true, '')
    if (target === false) return
    const given = target === true ? null : target
    const element = focusFirst([given, title, panes.detail])
    if (element === given) reveal(given)
    else entered = element
  }

  const returnToList = () => {
    const target = resolveFocusOption(options.finalFocus ?? true, '')
    if (target === false) return
    const own = Array.from(items.keys()).filter((item) => items.get(item)!.props.value === opened)
    const origin = own.find((item) => contains(item, lastInList)) ?? null
    const element = focusFirst([
      target === true ? null : target,
      origin,
      ...own,
      lastInList,
      panes.list,
    ])
    if (element !== panes.list) reveal(element)
  }

  const restoreList = () => {
    for (const [element, position] of positions) {
      if (!element.isConnected) positions.delete(element)
      else if (contains(panes.list, element)) scrollToPosition(element, position)
    }
  }

  /** Scrolls the page to the start of a pane that begins above what is seen. */
  const showStart = (pane: HTMLElement) => {
    const { top } = pane.getBoundingClientRect()
    const isAbove = getAncestors(root!).some((element) => {
      if (element.scrollTop <= 0) return false
      return top < (isPageScroller(element) ? 0 : element.getBoundingClientRect().top)
    })
    if (isAbove) pane.scrollIntoView({ block: 'start', inline: 'nearest', behavior: 'instant' })
  }

  const restoreAncestors = () => {
    const known = getAncestors(root!).filter((element) => positions.has(element))
    for (const element of known) scrollToPosition(element, positions.get(element)!)
    if (known.length === 0) showStart(panes.list!)
  }

  const rememberPositions = (event: Event) => {
    if (!root || !isListShown || (state.stacked && state.value !== null)) return
    const doc = ownerDocument(root)
    const target = event.target === doc ? doc.scrollingElement : (getTarget(event) as Element)
    if (contains(panes.list, target) || contains(target, root)) {
      positions.set(target!, readPosition(target!))
    }
  }

  const sync = (reason: ListDetailStackedChangeReason) => {
    const to = state.value
    if (to !== null) opened = to
    const painted = readPainted()
    const stacked = painted && getListDetailStacked(painted)
    if (!painted || stacked === null) {
      // The change waits for a layout, and where focus is by then is read again.
      before = undefined
      return
    }
    const from = settled
    const changed = from !== to
    const held = changed && before !== undefined ? before : readPlace()
    settled = to
    before = undefined
    syncExit(panes.list!)
    syncExit(panes.detail!)

    const isFirst = !state.measured
    const wasStacked = state.stacked
    if (isFirst || stacked !== wasStacked) {
      instance.batch(() => {
        context.set('stacked', stacked)
        context.set('measured', true)
      })
    }

    const isListBack = painted.list && !isListShown
    if (isListBack) restoreList()
    const active = getActive()
    if (changed && stacked) {
      if (to !== null) scrollToPosition(panes.detail!, { top: 0, left: 0 })
      // The page stays where it is for a reader outside the Root.
      if (active === null || getPane(active)) {
        if (to === null) restoreAncestors()
        else showStart(panes.detail!)
      }
    }
    if (isListBack) {
      for (const element of [panes.list!, ...getAncestors(root!)]) {
        positions.set(element, readPosition(element))
      }
    }
    isListShown = painted.list

    // Whoever moved it since the change, an `autofocus` or the app, keeps it.
    const isMoved = active !== null && active !== held?.element
    if (held && !isMoved && (changed || !isFirst) && (changed || stacked !== wasStacked)) {
      // The browser drops the focus of a hidden element later: it can still be the active one. Back
      // is hidden by the commit of this layout.
      const lost = !isReachable(held.element) || (!stacked && isInBack(held.element))
      const move = getListDetailFocusMove({ from, to, stacked, focus: held.pane, lost })
      if (move === 'detail') enterDetail()
      else if (move === 'list') returnToList()
    }

    if (stacked !== wasStacked) {
      options.onStackedChange?.(
        stacked,
        createChangeEventDetails(reason) as ListDetailStackedChangeEventDetails,
      )
    }
  }

  const syncOnce = () => {
    if (settled !== state.value) sync(REASONS.none)
  }

  const watchElement = (element: HTMLElement) => {
    observer?.observe(element)
    if (!observer && root && !state.measured) sync(REASONS.none)
  }

  return {
    attachRoot(element, watchProps) {
      root = element
      settled = state.value
      const doc = ownerDocument(element)
      const win = ownerWindow(element) as typeof globalThis & Window
      let isAttached = true

      let seen = state.value
      const stops = [
        instance.watch((tracker) => {
          const { value } = instance.view(tracker).state as ListDetailView
          if (value === seen) return
          seen = value
          entered = null
          if (before === undefined) before = readPlace()
          if (!state.changed) context.set('changed', true)
        }),
        // A microtask later, when what the app renders for the item is in the page too.
        watchProps?.(() => {
          if (settled !== state.value) queueMicrotask(() => isAttached && syncOnce())
        }),
        addEventListener(
          doc,
          'focusin',
          (event) => {
            const target = getTarget(event) as HTMLElement
            place = getPlace(target, false)
            if (place?.pane === 'list' && target !== panes.list) lastInList = target
          },
          true,
        ),
        addEventListener(doc, 'focusout', checkBlur, true),
        addEventListener(
          doc,
          'click',
          (event) => {
            if (getActive() !== null) return
            const pressed = closest<HTMLElement>(getTarget(event) as Element, PRESSABLE)
            place = pressed && getPlace(pressed, true)
          },
          true,
        ),
        // A scroll inside a shadow tree does not reach the document.
        ...Array.from(new Set<EventTarget>([doc, element.getRootNode()]), (target) =>
          addEventListener(target, 'scroll', rememberPositions, { capture: true, passive: true }),
        ),
      ]

      if (win.ResizeObserver) {
        const observe = () => {
          for (const each of [element, panes.list, panes.detail]) if (each) observer?.observe(each)
        }
        observer = new win.ResizeObserver(() => {
          const { measured, stacked } = state
          sync(measured ? REASONS.containerResize : REASONS.none)
          if (state.measured === measured && state.stacked === stacked) return
          // What the app shows for the new layout resizes the panes again in this frame, which the
          // browser reports as an error of the observer.
          observer?.disconnect()
          frame.request(observe)
        })
        observe()
      } else sync(REASONS.none)

      if (process.env.NODE_ENV !== 'production') {
        checks.start(0, () => {
          if (!panes.list || !panes.detail) warn(LIST_DETAIL_PANES_WARNING)
        })
      }

      return () => {
        isAttached = false
        for (const stop of stops) stop?.()
        observer?.disconnect()
        observer = undefined
        checks.clear()
        frame.cancel()
        exiting.forEach(releaseExit)
        positions.clear()
        isListShown = false
        before = undefined
        place = lastInList = entered = null
        if (root === element) root = null
      }
    },
    attachPane(pane, element) {
      panes[pane] = element
      let names: MutationObserver | undefined
      if (pane === 'detail') {
        const syncName = () => {
          const canHaveName = element.hasAttribute('role') || NAMEABLE.test(element.tagName)
          context.set('nameable', canHaveName && !element.hasAttribute('aria-label'))
        }
        syncName()
        names = new (ownerWindow(element).MutationObserver)(syncName)
        names.observe(element, { attributes: true, attributeFilter: ['aria-label', 'role'] })
      }
      watchElement(element)
      return () => {
        names?.disconnect()
        observer?.unobserve(element)
        releaseExit(element)
        if (panes[pane] === element) panes[pane] = null
      }
    },
    attachTitle(element) {
      title = element
      context.set('titled', true)
      // The detail loaded after it was shown, or its Title was replaced.
      const isWaiting =
        entered === panes.detail
          ? entered !== null && isFocused(entered)
          : entered?.isConnected === false && place?.element === entered && getActive() === null
      if (isWaiting) entered = focusFirst([element]) ?? entered
      return () => {
        if (title !== element) return
        title = null
        context.set('titled', false)
      }
    },
    attachItem(element, part) {
      items.set(element, part)
      return () => items.delete(element)
    },
    attachBack(element) {
      backs.add(element)
      return () => backs.delete(element)
    },
  }
}

// The kernel makes an api for each change source, and again when a destroyed instance is kept.
const runtimes = new WeakMap<AnyInstance, ListDetailApi>()

const on = (flag: unknown) => (flag ? '' : undefined)

const nativeButton = /* @__PURE__ */ opt.boolean({
  default: true,
  doc: 'Whether the component renders a native `<button>` element when replacing it\nvia the `render` prop.\nSet to `false` if the rendered element is a link.',
})

export interface ListDetailButtonProps {
  value?: string | undefined
  disabled?: boolean | undefined
  nativeButton?: boolean | undefined
}

const buttonAttrs = {
  type: (_: unknown, __: unknown, props: ListDetailButtonProps) =>
    props.nativeButton ? 'button' : undefined,
}

const isLink = (element: Element) => element.tagName === 'A' && element.hasAttribute('href')

/** Whether the browser opens the link elsewhere, so this page stays as it is. */
const opensElsewhere = (link: HTMLAnchorElement, event: MouseEvent) =>
  isModifiedClick(event) || link.hasAttribute('download') || !/^(?:_self)?$/i.test(link.target)

/** Space scrolls from a link; the binding runtime would press it as a button. */
function leaveSpaceToLink(event: KeyboardEvent, { el }: PartContext) {
  if (event.key === ' ' && isLink(el)) {
    ;(event as { preventBaseUIHandler?: () => void }).preventBaseUIHandler?.()
  }
}

const buttonEvents = { keydown: leaveSpaceToLink, keyup: leaveSpaceToLink }

const checkButton = (element: Element, props: ListDetailButtonProps) => {
  if (process.env.NODE_ENV !== 'production') {
    warnOnButtonMismatch(element, props.nativeButton ?? true)
  }
}

const stackedState = (state: ListDetailView) => ({ stacked: state.stacked })
const stackedAttr = { 'data-stacked': (state: ListDetailView) => on(state.stacked) }

const directionOf = (state: ListDetailView) =>
  getListDetailActivationDirection(state.value, state.changed || state.value !== state.initial)

export interface ListDetailPressApi extends ListDetailApi {
  /** Asks for another value from a press on `element`. */
  press(value: string | null, element: Element, event: Event): void
}

/**
 * ListDetail as a primitive: a list and the item picked from it, side by side or one at a time. The
 * app's CSS decides which, from `data-view` on the Root; the runtime observes what is painted, writes
 * `data-stacked`, and moves focus into the Detail and back to the Item when a pane goes away. Both
 * panes stay in the page. It has no roles, no list and no history of its own.
 */
export const listDetailPrimitive = /* @__PURE__ */ definePrimitive({
  name: 'list-detail',
  options: listDetailOptions,
  state: (options) => {
    const { value, defaultValue } = options as {
      value?: string | null
      defaultValue?: string | null
    }
    return {
      stacked: false,
      measured: false,
      changed: false,
      initial: (value === undefined ? defaultValue : value) ?? null,
      titled: false,
      nameable: false,
    }
  },
  api: (context): ListDetailPressApi => {
    let runtime = runtimes.get(context.instance)
    if (!runtime) {
      runtime = createListDetailRuntime(context as never)
      runtimes.set(context.instance, runtime)
    }
    return {
      ...runtime,
      press(value, element, event) {
        const link = isLink(element) ? (element as HTMLAnchorElement) : null
        if (link && opensElsewhere(link, event as MouseEvent)) return
        if (value === context.state.value) return
        const init: ChangeInit<ListDetailValueChangeReason, {}> = {
          reason: value === null ? REASONS.closePress : REASONS.itemPress,
          event,
          trigger: element,
        }
        // A canceled change keeps the pane, so the link must not leave it either.
        if (!context.change('value', value, init) && link) event.preventDefault()
      },
    }
  },
  slots: (slot) => ({
    root: slot({
      attrs: {
        'data-view': (state) => getListDetailView(state.value),
        'data-stacked': stackedAttr['data-stacked'],
        'data-empty': (state) => on(state.value === null),
        'data-activation-direction': directionOf,
      },
      bind: (el, part) =>
        part.api.attachRoot(el as HTMLElement, part.watchProps && ((fn) => part.watchProps!(fn))),
      state: (state): ListDetailRootState => ({
        value: state.value,
        view: getListDetailView(state.value),
        stacked: state.stacked,
        activationDirection: directionOf(state),
      }),
    }),
    list: slot({
      attrs: stackedAttr,
      bind: (el, part) => part.api.attachPane('list', el as HTMLElement),
      state: (state): ListDetailListState => stackedState(state),
    }),
    item: slot({
      props: {
        value: /* @__PURE__ */ opt.string({
          required: true,
          doc: 'The item the press opens.',
        }),
        disabled: /* @__PURE__ */ opt.boolean({
          default: false,
          doc: 'Whether the item ignores user interaction.',
        }),
        nativeButton,
      },
      attrs: {
        ...buttonAttrs,
        disabled: (_, __, props) => on(props.nativeButton && props.disabled),
        'aria-disabled': (_, __, props) =>
          props.disabled && !props.nativeButton ? 'true' : undefined,
        'aria-current': (state, _, props) => (state.value === props.value ? 'true' : undefined),
        'data-selected': (state, _, props) => on(state.value === props.value),
        'data-disabled': (_, __, props) => on(props.disabled),
      },
      on: buttonEvents,
      press({ el, api, props }, event) {
        if (props.disabled) event.preventDefault()
        else api.press(props.value, el, event)
      },
      bind(el, part) {
        checkButton(el, part.props)
        return part.api.attachItem(el as HTMLElement, part)
      },
      state: (state, _, props): ListDetailItemState => ({
        selected: state.value === props.value,
        disabled: Boolean(props.disabled),
      }),
    }),
    detail: slot({
      attrs: {
        'aria-labelledby': /* @__PURE__ */ ref(
          'title',
          undefined,
          (state) => state.titled && state.nameable,
        ),
        'data-stacked': stackedAttr['data-stacked'],
        'data-empty': (state) => on(state.value === null),
      },
      bind: (el, part) => part.api.attachPane('detail', el as HTMLElement),
      state: (state): ListDetailDetailState => ({
        stacked: state.stacked,
        empty: state.value === null,
      }),
    }),
    title: slot({ bind: (el, part) => part.api.attachTitle(el as HTMLElement) }),
    back: slot({
      props: { nativeButton },
      attrs: {
        ...buttonAttrs,
        // A server cannot tell: the CSS that shows both panes hides it until the layout is known.
        hidden: (state) => on(state.measured && !state.stacked),
        'data-stacked': stackedAttr['data-stacked'],
      },
      on: buttonEvents,
      press: ({ el, api }, event) => api.press(null, el, event),
      bind(el, part) {
        checkButton(el, part.props)
        return part.api.attachBack(el as HTMLElement)
      },
      state: (state): ListDetailBackState => stackedState(state),
    }),
    empty: slot({ present: (state) => state.value === null, instant: true }),
  }),
})

export const listDetailTags = {
  root: 'div',
  list: 'div',
  item: 'button',
  detail: 'div',
  title: 'h2',
  back: 'button',
  empty: 'div',
} as const

const STACKED = { 'data-stacked': 'Present while one pane is shown at a time, once observed.' }

/** The text of the docs data (`scripts/ui/docs/primitive.ts`): what the descriptors cannot hold. */
export const listDetailDocs = {
  component: 'ListDetail',
  source: 'packages/ui-dom/src/list-detail.ts',
  parts: {
    Root: {
      slot: 'root',
      export: 'ListDetailRoot',
      description:
        'Holds the two panes and the open item. Your CSS shows one pane or both, from `data-view`.\nRenders a `<div>` element.',
      options: true,
      props: {
        value: { type: 'string | null' },
        defaultValue: {
          type: 'string | null',
          default: 'null',
          description: 'The item that is open when first rendered.\nUse when uncontrolled.',
        },
        onValueChange: {
          type: '((value: string | null, eventDetails: ListDetailRootChangeEventDetails) => void)',
          description:
            'Event handler called when an Item or Back is pressed. `eventDetails.cancel()` keeps the pane.',
        },
        onStackedChange: {
          type: '((stacked: boolean, eventDetails: ListDetailStackedChangeEventDetails) => void)',
        },
        initialFocus: { type: 'FocusOption' },
        finalFocus: { type: 'FocusOption' },
      },
      attributes: {
        'data-view': 'The pane a stacked layout shows: `list` or `detail`.',
        ...STACKED,
        'data-empty': 'Present while no item is open.',
        'data-activation-direction':
          'The direction of the last change: `forward` into an item, `backward` to the list.',
      },
    },
    List: {
      slot: 'list',
      export: 'ListDetailList',
      description:
        'The list pane. Use `render` for a `<nav>` or a named `<section>`.\nRenders a `<div>` element.',
      attributes: STACKED,
    },
    Item: {
      slot: 'item',
      export: 'ListDetailItem',
      description:
        "Opens an item, with `aria-current` while it is open. Use `render` with `nativeButton={false}`\nfor a router's link.\nRenders a `<button>` element.",
      attributes: {
        'data-selected': 'Present when the item is open.',
        'data-disabled': 'Present when the item is disabled.',
      },
    },
    Detail: {
      slot: 'detail',
      export: 'ListDetailDetail',
      description:
        'The detail pane, named by its Title when `render` makes it a landmark. Keep it in the page\nwhile no item is open.\nRenders a `<div>` element.',
      attributes: { ...STACKED, 'data-empty': 'Present while no item is open.' },
    },
    Title: {
      slot: 'title',
      export: 'ListDetailTitle',
      description:
        'The heading of the detail, which has the focus when a stacked detail is shown.\nRenders an `<h2>` element.',
    },
    Back: {
      slot: 'back',
      export: 'ListDetailBack',
      description:
        'Goes back to the list. Hidden while both panes are shown. Use `render` with\n`nativeButton={false}` for a link to the list.\nRenders a `<button>` element.',
      attributes: STACKED,
    },
    Empty: {
      slot: 'empty',
      export: 'ListDetailEmpty',
      description: 'What the Detail shows while no item is open.\nRenders a `<div>` element.',
    },
  },
}

/** The values the server HTML state space renders (`scripts/ui/ssr-html/ssr-html-derive.ts`). */
export const listDetailSamples = {
  value: ['a'],
  defaultValue: [undefined, 'b'],
}

export const listDetailTree: PartTree = {
  component: 'ListDetail',
  root: {
    part: 'Root',
    options: true,
    children: [
      {
        part: 'List',
        children: [
          { part: 'Item', props: { value: 'a' }, children: ['First'] },
          { part: 'Item', props: { value: 'b', disabled: true }, children: ['Second'] },
        ],
      },
      {
        part: 'Detail',
        children: [
          { part: 'Back', children: ['Back'] },
          { part: 'Title', children: ['Message'] },
          { part: 'Empty', children: ['Nothing open'] },
        ],
      },
    ],
  },
}
