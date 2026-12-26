import {
  isComposingKeyEvent,
  DRILL_DOWN_MENU_DEFAULTS,
  DRILL_DOWN_MENU_HEIGHT,
  REASONS,
  VERTICAL_LIST_KEYS,
  getDrillDownMenuActive,
  getDrillDownMenuDirection,
  getDrillDownMenuKeyAction,
  getDrillDownMenuLabels,
  getDrillDownMenuLeft,
  getDrillDownMenuPosition,
  getDrillDownMenuWarnings,
  getListKeyTarget,
  isSameDrillDownMenuPath,
  popDrillDownMenuPath,
  pushDrillDownMenuPath,
  truncateDrillDownMenuPath,
} from '@hamur/ui-core'
import type {
  DrillDownMenuActivationDirection,
  DrillDownMenuLabels,
  DrillDownMenuPath,
  DrillDownMenuPathChangeReason,
  DrillDownMenuPosition,
} from '@hamur/ui-core'
import {
  defineOptions,
  definePrimitive,
  linked,
  opt,
  pressable,
  ref,
} from '@hamur/ui-core/primitive/index'
import type {
  AnyInstance,
  Linked,
  PartContext,
  PartNode,
  PartTree,
  ResolvedOptions,
} from '@hamur/ui-core/primitive/index'
import { getParentNode } from '@floating-ui/utils/dom'
import { generateId } from '@hamur/ui-utils/generateId'
import { ownerDocument, ownerWindow } from '@hamur/ui-utils/owner'
import { activeElement, closest, contains, getTarget } from '@hamur/ui-utils/shadowDom'
import { warn } from '@hamur/ui-utils/warn'
import { NON_EDITABLE_INPUT_TYPES } from './cell-controls'
import { isEditableTarget } from './editable-target'
import { afterAnimations } from './popups/animations'
import { tabbable } from './popups/tabbable'
import { Timeout } from './popups/timeout'
import { focusWithTabIndex } from './temporary-focus'

const drillDownMenuOptions = /* @__PURE__ */ defineOptions({
  path: /* @__PURE__ */ opt.value<DrillDownMenuPath, DrillDownMenuPathChangeReason>({
    controlled: true,
    default: DRILL_DOWN_MENU_DEFAULTS.path,
    reasons: [REASONS.triggerPress, REASONS.closePress, REASONS.escapeKey, REASONS.keyboard],
    doc: 'The values of the open Levels below the root, the last one shown. An empty array shows the root.',
  }),
  navigationKeys: /* @__PURE__ */ opt.boolean({
    default: DRILL_DOWN_MENU_DEFAULTS.navigationKeys,
    doc: 'Whether Up, Down, Home and End move focus between the rows of the Level, the arrow toward the end\nopens the focused Trigger and the arrow toward the start goes back.',
  }),
  labels: /* @__PURE__ */ opt.value<Partial<DrillDownMenuLabels>>({
    doc: 'The texts of the menu: `back`, the name of a Back with no text of its own ("Back").',
  }),
  onPathChangeComplete: /* @__PURE__ */ opt.callback<(path: string[]) => void>({
    doc: 'Event handler called once the slide to another Level has finished.',
  }),
})

export type DrillDownMenuOptions = ResolvedOptions<typeof drillDownMenuOptions>

export interface DrillDownMenuView {
  readonly path: DrillDownMenuPath
  readonly activationDirection: DrillDownMenuActivationDirection
  /** The active Level's height in px, `undefined` until it is measured. */
  readonly height: number | undefined
  /** The ids of the bound Levels, by value. */
  readonly levelIds: ReadonlyMap<string, string>
}

const on = (flag: unknown) => (flag ? '' : undefined)

const LEVEL = '[data-slot="drill-down-menu-level"]'
const BACK = '[data-slot="drill-down-menu-level-back"]'
const TITLE = '[data-slot="drill-down-menu-level-title"]'
const TRIGGER = '[data-slot="drill-down-menu-level-trigger"]'
const ROW = `${BACK},[data-slot="drill-down-menu-level-link"],${TRIGGER}`

const isRtl = (element: Element) =>
  ownerWindow(element).getComputedStyle(element).direction === 'rtl'

/** The Level's own elements, in order: those whose closest Level is this one. */
const within = (level: Element, selector: string) =>
  Array.from(level.querySelectorAll<HTMLElement>(selector)).filter(
    (each) => closest(each, LEVEL) === level,
  )

const focusedIn = (element: Element) => activeElement(ownerDocument(element))

/**
 * Scrolls the element into view, but nothing sideways: its Level may still be sliding in from outside
 * the Viewport.
 */
const reveal = (element: Element) => {
  const lefts: [Element, number][] = []
  let node: Node = element
  // The document element is its own parent.
  while (node !== (node = getParentNode(node))) {
    lefts.push([node as Element, (node as Element).scrollLeft])
  }
  element.scrollIntoView?.({ block: 'nearest', inline: 'nearest', behavior: 'instant' })
  for (const [each, left] of lefts) {
    if (each.scrollLeft !== left) each.scrollTo({ left, behavior: 'instant' })
  }
}

export interface DrillDownMenuApi {
  /** The Root's element (its `bind`): follows the path, focus, the height and the checks. */
  attachRoot(element: Element): () => void
  /** The arrows, Home, End and Escape. */
  rootKeyDown(event: KeyboardEvent, element: Element): void
  /** A Level's element and its `value`. */
  attachLevel(element: HTMLElement, part: PartContext): () => void
  /** A Trigger's element and its `value`. */
  attachTrigger(element: Element, part: PartContext): () => void
  /** A Title or a Back that may bind after its Level opened. */
  attachTarget(): void
  /** Opens `value` from the Level `from` (`undefined`: the root); whether the path changed. */
  open(
    value: string,
    from: string | undefined,
    reason: DrillDownMenuPathChangeReason,
    event: Event,
    trigger: Element,
  ): boolean
  /** Closes the Level `value`, by default the active one; whether the path changed. */
  back(
    reason: DrillDownMenuPathChangeReason,
    event: Event,
    value?: string,
    trigger?: Element,
  ): boolean
}

interface RootContext {
  readonly instance: AnyInstance
  readonly state: DrillDownMenuView
  readonly options: DrillDownMenuOptions
  set(key: string, value: unknown): void
  change(
    key: 'path',
    value: DrillDownMenuPath,
    init: { reason: DrillDownMenuPathChangeReason; event: Event; trigger?: Element | undefined },
  ): boolean
}

/** A change of path whose Level is not rendered as active yet. */
interface Pending {
  readonly leaving: HTMLElement | undefined
  /** Whether the Level was ahead, so it starts at the top. */
  readonly fresh: boolean
}

/** The focus owed to the active Level, kept until it has an element for it. */
interface OwedFocus {
  /** The Level gone back from, whose Trigger takes it. */
  readonly returnTo: string | undefined
  /** What had focus when the change was asked for. */
  readonly from: Element | null
  /** Whether the Root holds it meanwhile. */
  held: boolean
}

const apis = new WeakMap<AnyInstance, DrillDownMenuApi>()

// Cached per instance: a renderer that ends and starts the effects again (React's StrictMode)
// builds the api anew while the parts stay bound to the one they had.
function apiOf(context: RootContext): DrillDownMenuApi {
  let api = apis.get(context.instance)
  if (!api) apis.set(context.instance, (api = createRootApi(context)))
  return api
}

function createRootApi({ instance, state, options, set, change }: RootContext): DrillDownMenuApi {
  const levels = new Map<HTMLElement, () => string | undefined>()
  const triggers = new Map<Element, () => string>()
  /** The Trigger that opened each value: more than one may open the same. */
  const openers = new Map<string, Element>()
  let root: HTMLElement | undefined
  let path = state.path
  let requested: { readonly path: DrillDownMenuPath; readonly from: Element | null } | undefined
  let pending: Pending | undefined
  let focus: OwedFocus | undefined
  /** The Level that had focus last: a renderer may end it after the page lost its elements. */
  let focused: HTMLElement | undefined
  let measured: HTMLElement | undefined
  let observer: ResizeObserver | undefined
  let content: MutationObserver | undefined
  let slide: AbortController | undefined
  let scheduled = false
  const checks = new Timeout()
  const blurs = new Timeout()

  const levelOf = (value: string | undefined) => {
    for (const [element, valueOf] of levels) if (valueOf() === value) return element
    return undefined
  }

  const measure = () => {
    // A level that is not displayed has no height to keep.
    const height = measured?.offsetHeight
    if (height) set('height', height)
  }
  const observe = (level: HTMLElement | undefined) => {
    if (level === measured) return
    observer?.disconnect()
    measured = level
    if (!level) return
    const Observer = (ownerWindow(level) as typeof globalThis).ResizeObserver
    if (Observer) {
      observer = new Observer(measure)
      observer.observe(level)
    }
    measure()
  }

  const triggersOf = (level: HTMLElement, value: string | undefined) => {
    const isOpener = (each: Element) => Number(each === openers.get(value!))
    return within(level, TRIGGER)
      .filter((each) => triggers.get(each)?.() === value)
      .sort((a, b) => isOpener(b) - isOpener(a))
  }

  /** Moves focus to the first element of the Level that takes it; whether one did. */
  const focusLevel = (level: HTMLElement, returnTo: string | undefined) =>
    [
      ...triggersOf(level, returnTo),
      ...within(level, TITLE),
      ...within(level, BACK),
      ...(tabbable(level) as HTMLElement[]),
    ].some((each) => {
      each.focus({ preventScroll: true })
      if (!contains(each, focusedIn(each))) return false
      reveal(each)
      return true
    })

  /** Whether the user moved focus themselves since the change was asked for. */
  const hasMovedOn = ({ from, held }: OwedFocus) => {
    const active = focusedIn(root!)
    // The browser moves the focus of an `inert` or a removed element to the body.
    if (active === null || active === ownerDocument(root!).body) return held
    return active !== from && active !== root && !closest(active, `${LEVEL}[inert]`)
  }

  /** The Root takes the focus while the Level has nothing for it, so the keys still work. */
  const holdFocus = (owed: OwedFocus) => {
    owed.held = focusWithTabIndex(root!)
    if (content) return
    content = new (ownerWindow(root!) as typeof globalThis).MutationObserver(() => settle(true))
    content.observe(root!, { subtree: true, childList: true, attributes: true })
  }
  const releaseFocus = () => {
    focus = undefined
    content?.disconnect()
    content = undefined
  }

  const complete = (level: HTMLElement, leaving: HTMLElement | undefined) => {
    slide?.abort()
    slide = new AbortController()
    const { signal } = slide
    const done = () => {
      if (signal.aborted) return
      // The Viewport may only now be as high as the Level.
      const active = focusedIn(level)
      if (contains(level, active)) reveal(active!)
      options.onPathChangeComplete?.(path.slice())
    }
    afterAnimations(
      level,
      false,
      () => (leaving ? afterAnimations(leaving, false, done, signal) : done()),
      signal,
    )
  }

  // Runs once the renderer wrote the new path to the active Level: while it is `inert` it takes no
  // focus. The browser moves focus off the Level that became inert only when it renders next.
  // `rendered`: what the renderer had to write in this pass is there.
  const settle = (rendered = false) => {
    if (!root) return
    const level = levelOf(getDrillDownMenuActive(path))
    if (level?.hasAttribute('inert')) return
    const opened = level && pending
    if (level) {
      observe(level)
      pending = undefined
      if (opened?.fresh) level.scrollTop = 0
    }
    if (focus) {
      if (hasMovedOn(focus) || (level && focusLevel(level, focus.returnTo))) releaseFocus()
      else if (rendered) holdFocus(focus)
      else later()
    }
    if (opened) complete(level!, opened.leaving)
  }
  const later = () => {
    if (scheduled) return
    scheduled = true
    queueMicrotask(() => {
      scheduled = false
      settle(true)
    })
  }

  const check = () => {
    if (process.env.NODE_ENV === 'production' || !root) return
    // A tick later, so what binds in the same pass counts.
    checks.start(0, () => {
      const facts = {
        path,
        levels: Array.from(levels, ([element, valueOf]) => ({
          value: valueOf(),
          nested: Array.from(levels.keys()).some(
            (each) => each !== element && contains(each, element),
          ),
          back: within(element, BACK).length > 0,
          empty: element.childElementCount === 0,
        })),
        triggers: Array.from(triggers.values(), (valueOf) => valueOf()),
      }
      for (const message of getDrillDownMenuWarnings(facts)) warn(message)
    })
  }

  const follow = (next: DrillDownMenuPath) => {
    if (isSameDrillDownMenuPath(next, path)) return
    const previous = path
    path = next
    const asked = requested && isSameDrillDownMenuPath(requested.path, next) ? requested : undefined
    requested = undefined
    const direction = getDrillDownMenuDirection(previous, next)
    if (direction !== 'none') set('activationDirection', direction)
    const leaving = levelOf(getDrillDownMenuActive(previous))
    const incoming = levelOf(getDrillDownMenuActive(next))
    const active = root ? focusedIn(root) : null
    const inside = Array.from(levels.keys()).some(
      (each) => each !== incoming && contains(each, active),
    )
    pending = {
      leaving: leaving === incoming ? undefined : leaving,
      fresh: direction === 'forward',
    }
    if (direction !== 'none' && (asked || inside || focus)) {
      focus = {
        returnTo: asked && getDrillDownMenuLeft(previous, next),
        from: inside ? active : (asked ?? focus!).from,
        held: focus?.held ?? false,
      }
    }
    slide?.abort()
    check()
    settle()
  }

  const request = (
    next: string[],
    reason: DrillDownMenuPathChangeReason,
    event: Event,
    trigger: Element | undefined,
  ) => {
    if (isSameDrillDownMenuPath(next, state.path)) return false
    requested = { path: next, from: root ? focusedIn(root) : null }
    const changed = change('path', next, { reason, event, trigger })
    if (!changed) requested = undefined
    return changed
  }

  const move = (event: KeyboardEvent, element: Element) => {
    const focused = activeElement(ownerDocument(element)) as HTMLElement | null
    const level = levelOf(getDrillDownMenuActive(path))
    if (!focused || !level || closest(focused, LEVEL) !== level) return false
    const fromTitle = focused.matches(TITLE)
    if (!fromTitle && !focused.matches(ROW)) return false
    const rows = within(level, fromTitle ? `${ROW},${TITLE}` : ROW).filter(
      (each) => !closest(each, '[inert],[hidden]') && (each.checkVisibility?.() ?? true),
    )
    const next = getListKeyTarget(event.key, rows.indexOf(focused), rows.length, VERTICAL_LIST_KEYS)
    if (next !== null) rows[next].focus()
    return true
  }

  const api: DrillDownMenuApi = {
    attachRoot(element) {
      root = element as HTMLElement
      path = state.path
      const readFocus = () => {
        const active = focusedIn(element)
        focused = Array.from(levels.keys()).find((each) => contains(each, active))
      }
      const onFocusOut = () => blurs.start(0, readFocus)
      readFocus()
      element.addEventListener('focusin', readFocus)
      element.addEventListener('focusout', onFocusOut)
      const stop = instance.watch((tracker) => {
        follow((instance.view(tracker).state as unknown as DrillDownMenuView).path)
      })
      settle()
      later()
      check()
      return () => {
        stop()
        element.removeEventListener('focusin', readFocus)
        element.removeEventListener('focusout', onFocusOut)
        blurs.clear()
        releaseFocus()
        root = undefined
        focused = undefined
        pending = undefined
        requested = undefined
        slide?.abort()
        checks.clear()
        observer?.disconnect()
        observer = undefined
        measured = undefined
      }
    },
    attachLevel(element, part) {
      const valueOf = () => (part.options as DrillDownMenuLevelOptions).value
      levels.set(element, valueOf)
      if (!element.id) element.id = generateId('drill-down-menu-level')
      let value: string | undefined
      let id: string | undefined
      const release = () => {
        if (element === focused) {
          focus ??= { returnTo: undefined, from: null, held: false }
          later()
        }
        if (value === undefined || state.levelIds.get(value) !== id) return
        const ids = new Map(state.levelIds)
        ids.delete(value)
        set('levelIds', ids)
      }
      const sync = () => {
        if (value !== valueOf() || id !== element.id) {
          release()
          value = valueOf()
          id = element.id
          if (value !== undefined) set('levelIds', new Map(state.levelIds).set(value, id))
          check()
        }
      }
      sync()
      // A renderer may still write the attributes of what is in it.
      if (!focus) settle()
      const stop = part.watchProps?.(() => {
        sync()
        settle()
      })
      later()
      check()
      return () => {
        stop?.()
        levels.delete(element)
        release()
        if (measured === element) observe(undefined)
        check()
      }
    },
    attachTrigger(element, part) {
      triggers.set(element, () => (part.props as TriggerProps).value)
      later()
      check()
      const stop = part.watchProps?.(check)
      return () => {
        stop?.()
        triggers.delete(element)
        for (const [value, opener] of openers) if (opener === element) openers.delete(value)
      }
    },
    attachTarget() {
      later()
      check()
    },
    open(value, from, reason, event, trigger) {
      openers.set(value, trigger)
      return request(pushDrillDownMenuPath(state.path, from, value), reason, event, trigger)
    },
    back(reason, event, value, trigger) {
      const next =
        value === undefined
          ? popDrillDownMenuPath(state.path)
          : truncateDrillDownMenuPath(state.path, value)
      return request(next, reason, event, trigger)
    },
    rootKeyDown(event, element) {
      if (event.defaultPrevented) return
      const target = getTarget(event) as Element | null
      const trigger = target && closest(target, TRIGGER)
      const own = trigger && triggers.has(trigger) ? trigger : null
      const action = getDrillDownMenuKeyAction({
        key: event.key,
        modified: event.altKey || event.ctrlKey || event.metaKey || event.shiftKey,
        composing: isComposingKeyEvent(event),
        editable: isEditableTarget(target, element as HTMLElement, {
          allowInputTypes: NON_EDITABLE_INPUT_TYPES,
        }),
        trigger: own !== null,
        rtl: isRtl(element),
        depth: state.path.length,
        navigationKeys: options.navigationKeys,
      })
      if (action === null) return
      if (action === 'move' && !move(event, element)) return
      event.preventDefault()
      // The popup around the menu dismisses on Escape whatever its default, and a Sidebar moves
      // focus with the same arrows.
      event.stopPropagation()
      if (action === 'open') {
        const level = closest(own!, LEVEL) as HTMLElement
        api.open(triggers.get(own!)!(), levels.get(level)?.(), REASONS.keyboard, event, own!)
      } else if (action === 'back') api.back(REASONS.keyboard, event)
      else if (action === 'escape') api.back(REASONS.escapeKey, event)
    },
  }
  return api
}

/**
 * DrillDownMenu as a primitive: a multi-level list of links shown one Level at a time, with no menu
 * role. The Root is the `nav` landmark, named by the app, and holds `path`, the values of the open
 * Levels; the Viewport clips the Levels and carries the active one's height. The Levels are
 * `drillDownMenuLevelPrimitive`, siblings in the Viewport, each placed by `path` alone, so a server
 * renders any depth. While bound, the Root moves focus to the Title of the Level it opens and to the
 * Trigger it goes back to, and handles the arrows, Home, End and Escape.
 */
export const drillDownMenuPrimitive = /* @__PURE__ */ definePrimitive({
  name: 'drill-down-menu',
  options: drillDownMenuOptions,
  state: () => ({
    activationDirection: 'none' as DrillDownMenuActivationDirection,
    height: undefined as number | undefined,
    levelIds: new Map() as ReadonlyMap<string, string>,
  }),
  api: (context): DrillDownMenuApi => apiOf(context as unknown as RootContext),
  slots: (slot) => ({
    root: slot({
      attrs: {
        'data-activation-direction': (state) => state.activationDirection,
        'data-depth': (state) => String(state.path.length),
      },
      on: { keydown: (event, part) => part.api.rootKeyDown(event, part.el) },
      bind: (el, part) => part.api.attachRoot(el),
      state: (state) => ({
        activationDirection: state.activationDirection,
        depth: state.path.length,
      }),
    }),
    viewport: slot({
      attrs: {
        style: (state) =>
          state.height === undefined ? undefined : `${DRILL_DOWN_MENU_HEIGHT}:${state.height}px`,
      },
    }),
  }),
})

export const drillDownMenuTags = {
  root: 'nav',
  viewport: 'div',
} as const

const levelOptions = /* @__PURE__ */ defineOptions({
  value: /* @__PURE__ */ opt.string({
    doc: 'The value a Trigger and `path` name the Level by. The root Level has none.',
  }),
  /** The enclosing Root's instance, which the Level reads when it is made. */
  menu: /* @__PURE__ */ opt.value<AnyInstance | undefined>({ internal: true }),
})

export type DrillDownMenuLevelOptions = ResolvedOptions<typeof levelOptions>

export interface DrillDownMenuLevelView {
  readonly menu: Linked<typeof drillDownMenuPrimitive> | undefined
  /** Whether the Title is bound: the List is named by it only then. */
  readonly titles: number
  /** Whether the bound Back has no text. */
  readonly unnamedBack: boolean
}

interface TriggerProps {
  value: string
  nativeButton?: boolean | undefined
}

const pathOf = (state: DrillDownMenuLevelView) =>
  (state.menu?.state as DrillDownMenuView | undefined)?.path ?? DRILL_DOWN_MENU_DEFAULTS.path
const menuOf = (state: DrillDownMenuLevelView) =>
  state.menu?.instance.api as DrillDownMenuApi | undefined
const positionOf = (
  state: DrillDownMenuLevelView,
  options: DrillDownMenuLevelOptions,
): DrillDownMenuPosition => getDrillDownMenuPosition(pathOf(state), options.value)
const isTriggerOpen = (state: DrillDownMenuLevelView, props: TriggerProps) =>
  pathOf(state).includes(props.value)

const nativeButton = /* @__PURE__ */ opt.boolean({
  default: true,
  doc: 'Whether the component renders a native `<button>` element when replacing it via the `render` prop.',
})
const isNative = (_: unknown, props: { nativeButton?: boolean | undefined }) =>
  props.nativeButton ?? true
const never = () => false

export interface DrillDownMenuLevelApi {
  attachLevel(element: Element, part: PartContext): (() => void) | undefined
  attachTitle(): () => void
  attachBack(element: Element): () => void
}

function createLevelApi(context: {
  state: object
  set(key: string, value: unknown): void
}): DrillDownMenuLevelApi {
  const state = context.state as DrillDownMenuLevelView
  const set = (key: string, value: unknown) => context.set(key, value)
  return {
    attachLevel: (element, part) => menuOf(state)?.attachLevel(element as HTMLElement, part),
    attachTitle() {
      set('titles', state.titles + 1)
      menuOf(state)?.attachTarget()
      return () => set('titles', state.titles - 1)
    },
    attachBack(element) {
      const read = () => {
        const unnamed = !element.textContent?.trim()
        if (unnamed !== state.unnamedBack) set('unnamedBack', unnamed)
      }
      read()
      menuOf(state)?.attachTarget()
      const Mutations = (ownerWindow(element) as typeof globalThis).MutationObserver
      if (!Mutations) return () => {}
      const observer = new Mutations(read)
      observer.observe(element, { subtree: true, childList: true, characterData: true })
      return () => observer.disconnect()
    },
  }
}

const positionState = (state: DrillDownMenuLevelView, options: DrillDownMenuLevelOptions) => ({
  position: positionOf(state, options),
})

/**
 * A DrillDownMenu.Level as a primitive: the Level (`inert` unless it is the last of the Root's
 * `path`), its Back and Title, its List (named by the Title once it binds), the Items, the Links
 * (`aria-current="page"` while `active`) and the Triggers, disclosure buttons that open another Level
 * by its `value`. The renderer gives the Level its Root's instance (`menu`).
 */
export const drillDownMenuLevelPrimitive = /* @__PURE__ */ definePrimitive({
  name: 'drill-down-menu-level',
  options: levelOptions,
  uses: [
    /* @__PURE__ */ pressable({ slot: 'back', disabled: never, native: isNative }),
    /* @__PURE__ */ pressable({ slot: 'trigger', disabled: never, native: isNative }),
  ],
  state: (options: DrillDownMenuLevelOptions) => ({
    menu: {
      ...linked<typeof drillDownMenuPrimitive>(),
      initial: options.menu,
    } as unknown as ReturnType<typeof linked<typeof drillDownMenuPrimitive>>,
    titles: 0,
    unnamedBack: false,
  }),
  api: (context): DrillDownMenuLevelApi => createLevelApi(context as never),
  slots: (slot) => ({
    root: slot({
      attrs: {
        inert: (state, options) => on(positionOf(state, options) !== 'active'),
        'data-active': (state, options) => on(positionOf(state, options) === 'active'),
        'data-behind': (state, options) => on(positionOf(state, options) === 'behind'),
        'data-ahead': (state, options) => on(positionOf(state, options) === 'ahead'),
      },
      bind: (el, part) => part.api.attachLevel(el, part),
      state: positionState,
    }),
    back: slot({
      props: {
        nativeButton,
        'aria-label': /* @__PURE__ */ opt.string({ internal: true }),
        'aria-labelledby': /* @__PURE__ */ opt.string({ internal: true }),
      },
      attrs: {
        // A server cannot tell whether the Back has a text: the label names it once it binds.
        'aria-label': (state, _, props) =>
          props['aria-label'] ??
          (state.unnamedBack && props['aria-labelledby'] == null
            ? getDrillDownMenuLabels(state.menu?.options.labels).back
            : undefined),
        'aria-labelledby': (_, __, props) => props['aria-labelledby'],
      },
      press: ({ el, state, options }, event) => {
        if (options.value === undefined) return
        menuOf(state)?.back(REASONS.closePress, event, options.value, el)
      },
      bind: (el, part) => part.api.attachBack(el),
    }),
    title: slot({
      attrs: { tabindex: '-1' },
      bind: (_, part) => part.api.attachTitle(),
    }),
    list: slot({
      attrs: {
        // A server cannot tell whether a Title is rendered: it names the List once it binds.
        'aria-labelledby': /* @__PURE__ */ ref('title', undefined, (state) => state.titles > 0),
      },
    }),
    item: slot({}),
    link: slot({
      props: {
        active: /* @__PURE__ */ opt.boolean({
          default: false,
          doc: 'Whether the link is the current page: it gets `aria-current="page"` and `data-active`.',
        }),
      },
      attrs: {
        'aria-current': (_, __, props) => (props.active ? 'page' : undefined),
        'data-active': (_, __, props) => on(props.active),
      },
      state: (_, __, props) => ({ active: Boolean(props.active) }),
    }),
    trigger: slot({
      props: {
        value: /* @__PURE__ */ opt.value<string>({
          required: true,
          doc: 'The `value` of the Level it opens.',
        }),
        nativeButton,
      },
      attrs: {
        'aria-expanded': (state, _, props) => String(isTriggerOpen(state, props)),
        'aria-controls': (state, _, props) =>
          (state.menu?.state as DrillDownMenuView | undefined)?.levelIds.get(props.value),
        'data-open': (state, _, props) => on(isTriggerOpen(state, props)),
      },
      press: ({ el, state, options, props }, event) => {
        menuOf(state)?.open(props.value, options.value, REASONS.triggerPress, event, el)
      },
      bind: (el, part) => menuOf(part.state)?.attachTrigger(el, part),
      state: (state, _, props) => ({ open: isTriggerOpen(state, props) }),
    }),
  }),
})

export const drillDownMenuLevelTags = {
  root: 'div',
  back: 'button',
  title: 'h2',
  list: 'ul',
  item: 'li',
  link: 'a',
  trigger: 'button',
} as const

const LEVEL_PART = drillDownMenuLevelPrimitive

/** The text of the docs data (`scripts/ui/docs/primitive.ts`): what the descriptors cannot hold. */
export const drillDownMenuDocs = {
  component: 'DrillDownMenu',
  source: 'packages/ui-dom/src/drill-down-menu.ts',
  parts: {
    Root: {
      slot: 'root',
      export: 'DrillDownMenuRoot',
      description:
        'The navigation landmark around the Levels. Name it with `aria-label` or `aria-labelledby`; use\n`render` for a `<div>` inside a landmark that is already there.\nRenders a `<nav>` element.',
      options: true,
      props: {
        path: { type: 'string[]' },
        defaultPath: {
          type: 'string[]',
          default: '[]',
          description:
            'The open Levels when the menu is first rendered, to start at the current page.\nUse when uncontrolled.',
        },
        onPathChange: {
          type: '((path: string[], eventDetails: DrillDownMenuRootChangeEventDetails) => void)',
          description:
            'Event handler called before another Level is shown. `eventDetails.cancel()` keeps the Level.',
        },
        labels: { type: 'Partial<DrillDownMenuLabels>' },
      },
      attributes: {
        'data-activation-direction':
          'The direction of the last change of Level: `forward`, `backward`, or `none` before the first.',
        'data-depth': 'The number of open Levels below the root.',
      },
    },
    Viewport: {
      slot: 'viewport',
      export: 'DrillDownMenuViewport',
      description: 'Clips the Levels while they slide.\nRenders a `<div>` element.',
      cssVariables: {
        [DRILL_DOWN_MENU_HEIGHT]: {
          description: "The active Level's height, once it is measured.",
          type: 'length',
        },
      },
    },
    Level: {
      slot: 'root',
      primitive: LEVEL_PART,
      export: 'DrillDownMenuLevel',
      description:
        'One list of the menu. Render the Levels next to each other: every one but the last of `path` is\n`inert`.\nRenders a `<div>` element.',
      options: true,
      attributes: {
        'data-active': 'Present when the Level is the one shown.',
        'data-behind': 'Present when the Level is the root or an earlier one of `path`.',
        'data-ahead': 'Present when the Level is not in `path`.',
      },
    },
    Back: {
      slot: 'back',
      primitive: LEVEL_PART,
      export: 'DrillDownMenuBack',
      description:
        'Goes back one Level. Give it the name of the Level it goes to as its text.\nRenders a `<button>` element.',
      attributes: {},
      accepted: ['aria-label', 'aria-labelledby'],
    },
    Title: {
      slot: 'title',
      primitive: LEVEL_PART,
      export: 'DrillDownMenuTitle',
      description:
        "The Level's heading: it names the List and takes focus when the Level opens.\nRenders an `<h2>` element.",
      attributes: {},
      accepted: ['id'],
    },
    List: {
      slot: 'list',
      primitive: LEVEL_PART,
      export: 'DrillDownMenuList',
      description: 'The list of the Items, named by the Title.\nRenders a `<ul>` element.',
      attributes: {},
    },
    Item: {
      slot: 'item',
      primitive: LEVEL_PART,
      export: 'DrillDownMenuItem',
      description: 'One row: a Link, a Trigger, or both.\nRenders an `<li>` element.',
      attributes: {},
    },
    Link: {
      slot: 'link',
      primitive: LEVEL_PART,
      export: 'DrillDownMenuLink',
      description:
        "The link to a page. Use `render` for a router's link.\nRenders an `<a>` element.",
      attributes: { 'data-active': 'Present when the link is the current page.' },
    },
    Trigger: {
      slot: 'trigger',
      primitive: LEVEL_PART,
      export: 'DrillDownMenuTrigger',
      description: 'Opens the Level with its `value`.\nRenders a `<button>` element.',
      attributes: { 'data-open': 'Present when its Level is in `path`.' },
    },
  },
}

/** The values the server HTML state space renders (`scripts/ui/ssr-html/ssr-html-derive.ts`). */
export const drillDownMenuSamples = {
  path: [[], ['men']],
  defaultPath: [undefined, ['men', 'shoes']],
  labels: [undefined, { back: 'Previous' }],
}

const linkRow = (href: string, label: string, active?: boolean): PartNode => ({
  part: 'Item',
  children: [{ part: 'Link', props: active ? { href, active } : { href }, children: [label] }],
})
const triggerRow = (value: string, label: string): PartNode => ({
  part: 'Item',
  children: [{ part: 'Trigger', props: { value }, children: [label] }],
})

export const drillDownMenuTree: PartTree = {
  component: 'DrillDownMenu',
  root: {
    part: 'Root',
    options: true,
    props: { 'aria-label': 'All departments' },
    children: [
      {
        part: 'Viewport',
        children: [
          {
            part: 'Level',
            children: [
              { part: 'List', children: [triggerRow('men', 'Men'), linkRow('#women', 'Women')] },
            ],
          },
          {
            part: 'Level',
            props: { value: 'men' },
            children: [
              { part: 'Back', children: ['All departments'] },
              { part: 'Title', children: ['Men'] },
              {
                part: 'List',
                children: [linkRow('#men', 'All Men'), triggerRow('shoes', 'Shoes')],
              },
            ],
          },
          {
            part: 'Level',
            props: { value: 'shoes' },
            children: [
              { part: 'Back', children: ['Men'] },
              { part: 'Title', children: ['Shoes'] },
              { part: 'List', children: [linkRow('#shoes', 'All Shoes', true)] },
            ],
          },
        ],
      },
    ],
  },
}
