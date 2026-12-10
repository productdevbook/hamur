import {
  findTabKey,
  getTabActivationDirection,
  pickTabOffsets,
  resolveTranslateLength,
} from '@hamur/ui-core'
import type {
  TabActivationDirection,
  TabIndicatorGeometry,
  TabsOrientation,
  TabValue,
} from '@hamur/ui-core'
import {
  findFirstEnabledTabValue,
  findSelectedTab,
  getTabIdByPanelValue,
  getTabIndicatorRenderState,
  resolveTabActivationDirectionState,
  shouldActivateTabOnFocus,
  TabsValueReconciler,
} from '@hamur/ui-core/tabs'
import type {
  TabMetadata,
  TabsAutomaticChangeReason,
  TabIndicatorRenderState,
} from '@hamur/ui-core/tabs'
import type { ChangeAction } from '@hamur/ui-core/action'
import { REASONS } from '@hamur/ui-core/events'
import type { ChangeEventDetails } from '@hamur/ui-core/events'
import {
  defineOptions,
  definePrimitive,
  keyed,
  opt,
  pressable,
} from '@hamur/ui-core/primitive/index'
import type {
  AnyInstance,
  ChangeDetails,
  Context,
  Keyed,
  PartContext,
  ResolvedOptions,
} from '@hamur/ui-core/primitive/index'
import { ownerDocument, ownerWindow } from '@hamur/ui-utils/owner'
import { activeElement, closest, contains } from '@hamur/ui-utils/shadowDom'
import { getParentNode, isHTMLElement, isLastTraversableNode } from '@floating-ui/utils/dom'
import { createAnimationsFinished } from './popups/animations'
import { CompositeListController } from './popups/compositeList'
import { ACTIVE_COMPOSITE_ITEM } from './popups/compositeRoot'
import { getCssDimensions } from './popups/cssDimensions'
import { Frame, flushStyles } from './popups/timeout'
import { rovingFocusRoot, rovingFocusSlots } from './roving-focus'
import type { RovingFocus, RovingFocusRootApi, RovingFocusSlotsApi } from './roving-focus'
import type { PartTree } from '@hamur/ui-core/primitive/index'

/**
 * Extracts the 2D translation and scale from the element's computed `transform` matrix.
 * The `translate`, `rotate` and `scale` longhands are separate properties and are not reflected
 * in the computed `transform` value.
 *
 * Pass `computedStyle` when the caller has already resolved it to avoid a second lookup.
 */
export function getElementTransform(element: HTMLElement, computedStyle?: CSSStyleDeclaration) {
  const transform = (computedStyle ?? ownerWindow(element).getComputedStyle(element)).transform
  let translateX = 0
  let translateY = 0
  let scale = 1

  if (transform && transform !== 'none') {
    const matrix = transform.match(/matrix(?:3d)?\(([^)]+)\)/)
    if (matrix) {
      const values = matrix[1].split(', ').map(parseFloat)
      if (values.length === 6) {
        translateX = values[4]
        translateY = values[5]
        scale = Math.sqrt(values[0] * values[0] + values[1] * values[1])
      } else if (values.length === 16) {
        translateX = values[12]
        translateY = values[13]
        scale = values[0]
      }
    }
  }

  return { x: translateX, y: translateY, scale }
}

/** The direction the selection moved, from the tabs' positions on screen. */
export function computeTabActivationDirection(
  oldValue: TabValue,
  newValue: TabValue,
  orientation: TabsOrientation,
  tabMap: ReadonlyMap<Node, { value: TabValue | undefined }>,
): TabActivationDirection {
  const positionProp = orientation === 'horizontal' ? 'left' : 'top'
  const getPosition = (value: TabValue) => {
    const tab = findTabKey(tabMap, value) as HTMLElement | null
    return tab == null ? undefined : tab.getBoundingClientRect()[positionProp]
  }

  // The positions are read only for a pair of non-null values, as `getTabActivationDirection`
  // returns early for the others.
  if (oldValue == null || newValue == null) {
    return 'none'
  }

  return getTabActivationDirection({
    oldValue,
    newValue,
    orientation,
    oldPosition: getPosition(oldValue),
    newPosition: getPosition(newValue),
  })
}

/** Observes the tab list and its tabs, and tells the indicators to measure again on a resize. */
export class TabsListObserver {
  private listeners = new Set<() => void>()
  private tabElements = new Set<HTMLElement>()
  private observer: ResizeObserver | null = null

  /** Starts observing for `listElement`; returns the cleanup. */
  connect(listElement: HTMLElement | null) {
    if (typeof ResizeObserver === 'undefined') {
      return undefined
    }

    const observer = new ResizeObserver(() => {
      this.listeners.forEach((listener) => {
        listener()
      })
    })

    this.observer = observer

    if (listElement) {
      observer.observe(listElement)
    }

    this.tabElements.forEach((element) => {
      observer.observe(element)
    })

    return () => {
      observer.disconnect()
      this.observer = null
    }
  }

  registerIndicatorUpdateListener = (listener: () => void) => {
    this.listeners.add(listener)
    return () => {
      this.listeners.delete(listener)
    }
  }

  registerTabResizeObserverElement = (element: HTMLElement) => {
    this.tabElements.add(element)
    this.observer?.observe(element)
    return () => {
      this.tabElements.delete(element)
      this.observer?.unobserve(element)
    }
  }
}

/** Tracks a pointer press on a tab, so a focus caused by it does not activate the tab. */
export class TabPressTracker {
  pressing = false
  mainButton = false

  onPointerDown(event: { button: number; currentTarget: Element }) {
    this.pressing = true
    // Secondary presses (context menu, middle click) may focus the tab, but must not activate it
    // with `activateOnFocus`.
    this.mainButton = event.button === 0

    // Registered for every button so a secondary press doesn't leave the tab stuck in the pressing
    // state, which would suppress later focus activation.
    const doc = ownerDocument(event.currentTarget)

    const handlePointerEnd = () => {
      this.pressing = false
      this.mainButton = false
      doc.removeEventListener('pointerup', handlePointerEnd)
      doc.removeEventListener('pointercancel', handlePointerEnd)
    }

    doc.addEventListener('pointerup', handlePointerEnd)
    doc.addEventListener('pointercancel', handlePointerEnd)
  }
}

/**
 * The position and size of the active tab inside the tab list, for the indicator's custom
 * properties.
 */
export function getTabIndicatorGeometry(
  activeTab: HTMLElement,
  tabsListElement: HTMLElement,
): TabIndicatorGeometry {
  const { width: computedWidth, height: computedHeight } = getCssDimensions(activeTab)
  const { width: tabListWidth, height: tabListHeight } = getCssDimensions(tabsListElement)
  const tabRect = activeTab.getBoundingClientRect()
  const tabsListRect = tabsListElement.getBoundingClientRect()
  const scaleX = tabListWidth > 0 ? tabsListRect.width / tabListWidth : 1
  const scaleY = tabListHeight > 0 ? tabsListRect.height / tabListHeight : 1

  // Layout offsets are immune to transforms, but lose sub-pixel precision.
  const layoutOffset = getLayoutOffset(activeTab, tabsListElement)

  const rectLeft =
    (tabRect.left - tabsListRect.left) / scaleX +
    tabsListElement.scrollLeft -
    tabsListElement.clientLeft
  const rectTop =
    (tabRect.top - tabsListRect.top) / scaleY +
    tabsListElement.scrollTop -
    tabsListElement.clientTop

  // The rect-based offset is sub-pixel-precise but is derived from projected viewport geometry: a
  // rotation, skew, flip, perspective or 3D transform on the tab or any ancestor warps it beyond
  // what the scale division can undo. The active tab's own translation moves the rect but not the
  // layout offset, so it is stripped from the comparison; the indicator is a sibling of the tab and
  // does not inherit its transform.
  const { left, top } = pickTabOffsets({
    layout: layoutOffset,
    rect: { left: rectLeft, top: rectTop },
    tabTranslation: getActiveTabTranslation(activeTab),
  })

  const width = computedWidth
  const height = computedHeight
  return {
    left,
    top,
    width,
    height,
    right: tabsListElement.scrollWidth - left - width,
    bottom: tabsListElement.scrollHeight - top - height,
  }
}

function getLayoutOffset(element: HTMLElement, ancestor: HTMLElement) {
  const elementOffset = getCumulativeOffset(element)
  const ancestorOffset = getCumulativeOffset(ancestor)

  let left = elementOffset.left - ancestorOffset.left - ancestor.clientLeft
  let top = elementOffset.top - ancestorOffset.top - ancestor.clientTop

  // `offsetLeft`/`offsetTop` describe layout, and scrolling doesn't change layout: a scroll
  // container between the tab and the list moves the tab on screen while its layout slot stays
  // put. Subtract that scroll so this offset remains comparable with the rect-based one, otherwise
  // the difference reads as transform distortion, the rect offset is rejected, and the indicator
  // is left behind by the full scroll amount. The list's own scroll is deliberately excluded: the
  // indicator sits inside it and scrolls along with the tab.
  //
  // `getParentNode` crosses shadow boundaries (and slots), so a tab inside a shadow root still
  // reaches the scroll containers between it and the list.
  let node: Node | null = getParentNode(element)
  while (isHTMLElement(node) && node !== ancestor && !isLastTraversableNode(node)) {
    left -= node.scrollLeft
    top -= node.scrollTop
    node = getParentNode(node)
  }

  return { left, top }
}

function getCumulativeOffset(element: HTMLElement) {
  let left = 0
  let top = 0
  let currentElement: HTMLElement | null = element

  while (currentElement != null) {
    left += currentElement.offsetLeft
    top += currentElement.offsetTop

    const offsetParent = currentElement.offsetParent as HTMLElement | null
    if (offsetParent != null) {
      left += offsetParent.clientLeft
      top += offsetParent.clientTop
    }

    currentElement = offsetParent
  }

  return { left, top }
}

// The active tab's own 2D translation, in CSS pixels: the translation component of the computed
// `transform` matrix plus the `translate` longhand. CSS composes the two as
// `translate -> rotate -> scale -> transform`, so adding them is only exact when no rotation or
// scale is in play. That is enough here: with either of those present the agreement check rejects
// the rect-based offset regardless of the translation, and the tab's layout slot is used instead.
function getActiveTabTranslation(element: HTMLElement) {
  const computedStyle = ownerWindow(element).getComputedStyle(element)
  const { x, y } = getElementTransform(element, computedStyle)
  let translateX = x
  let translateY = y

  // The `translate` longhand is a separate property and is not reflected in the computed
  // `transform` matrix. `getComputedStyle` resolves absolute and font-relative lengths to pixels
  // but keeps percentages, which resolve against the tab's border box.
  const { translate } = computedStyle
  if (translate && translate !== 'none') {
    const parts = translate.split(' ')
    translateX += resolveTranslateLength(parts[0], element.offsetWidth)
    translateY += resolveTranslateLength(parts[1], element.offsetHeight)
  }

  return { x: translateX, y: translateY }
}

export type TabsChangeExtra = { activationDirection: TabActivationDirection }

export const tabsOptions = /* @__PURE__ */ defineOptions({
  value: /* @__PURE__ */ opt.action(
    /* @__PURE__ */ opt.value<
      TabValue,
      typeof REASONS.none | TabsAutomaticChangeReason,
      TabsChangeExtra
    >({
      controlled: true,
      default: 0,
      reasons: [REASONS.none, REASONS.initial, REASONS.disabled, REASONS.missing],
      details: /* @__PURE__ */ opt.details<TabsChangeExtra>(),
      doc: 'The value of the currently active `Tab`. Use when the component is controlled.\nWhen the value is `null`, no Tab will be active.',
    }),
  ),
  valueChangeAction: /* @__PURE__ */ opt.value<
    ChangeAction<TabValue, ChangeDetails<typeof REASONS.none, TabsChangeExtra>>
  >({
    action: true,
    doc: 'An async function run after `onValueChange` with the new value and its details, which carry a `signal`. It runs for a change the user makes, not for an automatic fallback. While its promise is pending, the tabs show the new value and their parts have `data-pending`; when it rejects, the tabs show the last confirmed value again.',
  }),
  onActionError: /* @__PURE__ */ opt.value<
    (error: unknown, details: ChangeDetails<typeof REASONS.none, TabsChangeExtra>) => void
  >({
    doc: 'Called with the reason when `valueChangeAction` fails. Without it, the error is reported with `reportError`.',
  }),
  orientation: /* @__PURE__ */ opt.enum(['horizontal', 'vertical'], {
    default: 'horizontal',
    doc: 'The component orientation (layout flow direction).',
  }),
})

export type TabsFlags = ResolvedOptions<typeof tabsOptions>
export type TabsMap = ReadonlyMap<Element, TabMetadata & { index: number }>

export interface TabsView {
  readonly value: TabValue
  readonly pending?: boolean
  readonly actionError?: unknown
  readonly tabMap: TabsMap
  /** The id of the panel each value shows, the last one registered winning. */
  readonly panelIds: ReadonlyMap<TabValue, string>
  /** Each panel's index among the panels, by its key. */
  readonly panelIndex: ReadonlyMap<unknown, number>
  /** The keys of the panels whose exit runs. */
  readonly exiting: ReadonlySet<unknown>
  /** The value whose panels begin their enter. */
  readonly entering: Keyed<TabValue>
  readonly activationDirection: TabActivationDirection
  readonly activateOnFocus: boolean
  readonly loopFocus: boolean
  readonly listElement: HTMLElement | null
  /** Raised when the tab list or a tab resizes: the indicator measures again. */
  readonly measure: number
  readonly tabStop: Keyed<unknown>
}

export interface TabsPartProps {
  readonly key?: unknown
  readonly id?: string | undefined
  readonly value?: TabValue
  readonly disabled?: boolean | undefined
  readonly keepMounted?: boolean | undefined
}

export interface TabsApi extends RovingFocusRootApi, RovingFocusSlotsApi {
  /**
   * A tab's activation: `onValueChange` with the direction, then the write unless canceled. A
   * caller's own `details` (a custom part's) are passed to `onValueChange` in place of new ones, so
   * its reason and its cancel are kept.
   */
  select(value: TabValue, event: Event | undefined, details?: ChangeEventDetails): void
  attachRoot(): () => void
  attachList(element: HTMLElement, part: PartContext): () => void
  attachTab(element: HTMLElement): () => void
  attachPanel(element: HTMLElement, part: PartContext): () => void
  attachIndicator(element: HTMLElement): () => void
}

interface TabsRuntime {
  set: (key: string, value: unknown) => void
  /** The value the committed direction was computed from. */
  previous: TabValue
  /** The value the panels last entered for. */
  shown: TabValue
  readonly reconciler: TabsValueReconciler
  readonly panels: CompositeListController
  readonly observer: TabsListObserver
  readonly frame: Frame
  readonly elements: Set<HTMLElement>
}

const runtimes = new WeakMap<AnyInstance, TabsRuntime>()
const trackers = new WeakMap<Element, TabPressTracker>()
const EMPTY_MAP = new Map()
const NO_INDICES: number[] = []
const on = (flag: unknown) => (flag ? '' : undefined)

/** The instance's runtime, kept across a rebuilt api (StrictMode). */
function runtimeOf(instance: AnyInstance) {
  const kept = runtimes.get(instance)
  if (kept) return kept
  const options = instance.options as TabsFlags & { defaultValue?: TabValue }
  const value = (instance.state as unknown as TabsView).value
  const elements = { current: [] as Array<HTMLElement | null> }
  const panels: CompositeListController = new CompositeListController({
    getElementsRef: () => elements,
    onMapChange: (map) => {
      const index = new Map<unknown, number>()
      for (const entry of map.values()) index.set((entry as { key?: unknown }).key, entry.index)
      runtime.set('panelIndex', index)
    },
    requestFlush: () => panels.flushIfDirty(),
  })
  const runtime: TabsRuntime = {
    set: () => {},
    previous: value,
    shown: value,
    reconciler: new TabsValueReconciler(options.defaultValue, options.defaultValue !== undefined),
    panels,
    observer: new TabsListObserver(),
    frame: new Frame(),
    elements: new Set(),
  }
  runtimes.set(instance, runtime)
  return runtime
}

const isActive = (state: TabsView, props: TabsPartProps) => props.value === state.value
const tabDisabled = (_: unknown, __: unknown, props: TabsPartProps) => Boolean(props.disabled)
const isMounted = (state: TabsView, props: TabsPartProps) =>
  isActive(state, props) || state.exiting.has(props.key)
const panelStatus = (state: TabsView, props: TabsPartProps) => {
  if (!isActive(state, props)) return state.exiting.has(props.key) ? 'ending' : undefined
  return state.entering.is(props.value) ? 'starting' : undefined
}

let measured: { key: unknown[]; result: TabIndicatorRenderState } | undefined
/** What the indicator renders, measured from the active tab once per change of what it reads. */
function indicatorOf(state: TabsView): TabIndicatorRenderState {
  const key = [state.tabMap, state.value, state.listElement, state.measure]
  if (measured && key.every((value, index) => Object.is(value, measured!.key[index])))
    return measured.result
  const list = state.listElement
  const tab =
    state.value != null && list
      ? (findTabKey(state.tabMap, state.value) as HTMLElement | null)
      : null
  const result = getTabIndicatorRenderState(tab && list ? getTabIndicatorGeometry(tab, list) : null)
  measured = { key, result }
  return result
}

const common = {
  'data-orientation': (_: TabsView, options: TabsFlags) => options.orientation,
  'data-activation-direction': (state: TabsView) => state.activationDirection,
  'data-pending': (state: TabsView) => (state.pending === true ? '' : undefined),
}
const commonState = (state: TabsView, options: TabsFlags) => ({
  orientation: options.orientation as TabsOrientation,
  tabActivationDirection: state.activationDirection,
  pending: state.pending === true,
  actionError: state.actionError,
})

const key = /* @__PURE__ */ opt.value<unknown>({ internal: true })
const id = /* @__PURE__ */ opt.string({ internal: true })

/** Moves the tab stop to the active tab while focus is outside the tab list. */
function followActiveTab(roving: RovingFocus, list: HTMLElement, state: TabsView) {
  const element = findTabKey(state.tabMap, state.value) as HTMLElement | null
  const metadata = element ? state.tabMap.get(element) : undefined
  if (!element || !metadata || metadata.disabled || metadata.index === roving.highlightedIndex)
    return
  const focused = activeElement(ownerDocument(list))
  if (focused && contains(list, focused)) return
  // A tab hidden inside the list does not take the tab stop back from the rendered tab.
  const hidden = closest(element, '[hidden]')
  if (hidden && contains(list, hidden)) return
  roving.highlight(metadata.index)
}

type OwnApi = Omit<TabsApi, keyof RovingFocusRootApi | keyof RovingFocusSlotsApi>

function createApi(context: Context<typeof tabsOptions, object>): OwnApi {
  const { instance } = context
  const set = context.set as (key: string, value: unknown) => void
  const view = () => context.state as unknown as TabsView
  const flags = () => context.options as TabsFlags
  const runtime = runtimeOf(instance)
  runtime.set = set
  const read = (tracker: Parameters<typeof instance.view>[0]) =>
    instance.view(tracker) as unknown as { state: TabsView; options: TabsFlags }

  // The direction from the previous value to the new one, computed as the value changes so the
  // parts' first render with the new value has it; the panels' enter starts with it.
  context.own(
    instance.watch((tracker) => {
      const { state, options } = read(tracker)
      const { value, tabMap } = state
      const previous = runtime.previous
      const next = resolveTabActivationDirectionState({
        previousValue: previous,
        value,
        committedDirection: view().activationDirection,
        computeDirection: () =>
          computeTabActivationDirection(previous, value, options.orientation, tabMap),
        hasTab: (tabValue) => findTabKey(tabMap, tabValue) != null,
      })
      runtime.previous = next.nextPreviousValue
      instance.batch(() => {
        if (next.tabActivationDirection !== view().activationDirection)
          set('activationDirection', next.tabActivationDirection)
        if (runtime.shown === value) return
        runtime.shown = value
        set('entering', value)
        runtime.frame.request(() => {
          // The frame runs before the browser's style pass: resolve the starting style first, or a
          // renderer that removes it in a microtask makes the enter transition start from nothing.
          for (const panel of runtime.elements)
            if (panel.hasAttribute('data-starting-style')) flushStyles(panel)
          if (view().entering.value === value) set('entering', undefined)
        })
      })
    }),
  )

  const reconcile = (state: TabsView, options: TabsFlags) => {
    // Controlled roots keep the exact value their parent supplies.
    if (options.value !== undefined || instance.destroyed) return
    const { value, tabMap } = state
    runtime.reconciler.reconcile(
      {
        value,
        tabCount: tabMap.size,
        firstTab: tabMap.keys().next().value,
        selected: findSelectedTab(tabMap.values(), value),
        firstEnabledValue: findFirstEnabledTabValue(tabMap.values()),
      },
      {
        commit(fallback) {
          runtime.previous = fallback
          instance.batch(() => {
            set('value', fallback)
            set('activationDirection', 'none')
          })
        },
        notify(next, reason) {
          context.change('value', next, {
            reason,
            details: { activationDirection: 'none' },
            automatic: true,
          })
        },
      },
    )
  }
  context.own(
    instance.watch((tracker) => {
      const { state, options } = read(tracker)
      // The last tabs leave the map while their elements are still in the page (a renderer
      // unbinds before it removes): whether they left or were hidden is known after the commit.
      if (state.tabMap.size === 0 && options.value === undefined)
        queueMicrotask(() => reconcile(view(), instance.options as unknown as TabsFlags))
      else reconcile(state, options)
    }),
  )

  context.own(
    runtime.observer.registerIndicatorUpdateListener(() => set('measure', view().measure + 1)),
  )
  context.own(() => runtime.frame.cancel())

  return {
    select(next, event, shared) {
      const { value, tabMap } = view()
      const activationDirection = computeTabActivationDirection(
        value,
        next,
        flags().orientation,
        tabMap,
      )
      if (shared)
        (shared as { activationDirection?: TabActivationDirection }).activationDirection =
          activationDirection
      context.change('value', next, {
        reason: REASONS.none,
        event,
        details: { activationDirection },
        shared: shared as never,
      })
    },
    attachRoot() {
      runtime.panels.mount()
      return () => runtime.panels.unmount()
    },
    attachList(element, part) {
      const { roving } = instance.api as unknown as TabsApi
      const writeProps = () => {
        const props = part.props as { activateOnFocus?: boolean; loopFocus?: boolean }
        const activate = props.activateOnFocus ?? false
        const loop = props.loopFocus ?? true
        instance.batch(() => {
          if (view().activateOnFocus !== activate) set('activateOnFocus', activate)
          if (view().loopFocus !== loop) set('loopFocus', loop)
        })
      }
      writeProps()
      set('listElement', element)
      const disconnect = runtime.observer.connect(element)
      const follow = () => followActiveTab(roving, element, view())
      const stopMap = roving.subscribe(() => {
        if (roving.map !== view().tabMap) set('tabMap', roving.map)
        follow()
      })
      // A list mounted in place of another applies the map the old one's tabs left.
      if (roving.map !== view().tabMap) set('tabMap', roving.map)
      const stopValue = instance.watch((tracker) => {
        void read(tracker).state.value
        follow()
      })
      const stopProps = part.watchProps?.(writeProps)
      return () => {
        stopMap()
        stopValue()
        stopProps?.()
        disconnect?.()
        if (view().listElement === element) set('listElement', null)
      }
    },
    attachTab(element) {
      trackers.set(element, new TabPressTracker())
      const unobserve = runtime.observer.registerTabResizeObserverElement(element)
      return () => {
        unobserve()
        trackers.delete(element)
      }
    },
    // The indicator's own box counts in the list's scroll size: it is measured again once laid out.
    attachIndicator: (element) => runtime.observer.registerTabResizeObserverElement(element),
    attachPanel(element, part) {
      const props = () => part.props as TabsPartProps
      const exit = createAnimationsFinished({ getElement: () => element })
      let abort: AbortController | undefined
      let open = isActive(view(), props())
      let registered: [TabValue, string | undefined] | undefined
      const exiting = (add: boolean) => {
        const own = props().key
        const current = view().exiting
        if (current.has(own) === add) return
        const next = new Set(current)
        if (add) next.add(own)
        else next.delete(own)
        set('exiting', next)
      }
      const unregister = () => {
        if (!registered) return
        const [value, panelId] = registered
        registered = undefined
        // Another panel with the same value took ownership meanwhile: its registration stays.
        if (panelId === undefined || view().panelIds.get(value) !== panelId) return
        const next = new Map(view().panelIds)
        next.delete(value)
        set('panelIds', next)
      }
      const register = () => {
        const { value, id: panelId } = props()
        if (registered && Object.is(registered[0], value) && registered[1] === panelId) return
        unregister()
        registered = [value, panelId]
        if (panelId === undefined) return
        const next = new Map(view().panelIds)
        next.set(value, panelId)
        set('panelIds', next)
      }
      const sync = (state: TabsView) => {
        register()
        const next = isActive(state, props())
        if (next === open) return
        open = next
        abort?.abort()
        abort = undefined
        if (next) {
          exiting(false)
          return
        }
        exiting(true)
        const signal = (abort = new AbortController()).signal
        exit.run(() => exiting(false), signal)
      }
      runtime.elements.add(element)
      runtime.panels.register(element, {
        metadata: { key: props().key },
        index: null,
        label: undefined,
        textRef: undefined,
      })
      const stop = instance.watch((tracker) => sync(read(tracker).state))
      const stopProps = part.watchProps?.(() => sync(view()))
      return () => {
        stop()
        stopProps?.()
        abort?.abort()
        exit.cancel()
        unregister()
        exiting(false)
        runtime.elements.delete(element)
        runtime.panels.unregister(element)
      }
    },
  }
}

/**
 * Tabs as a primitive (01 · The primitive): a root holding the value; a tab list that is a roving
 * focus group (`rovingFocusRoot` on the `list` slot) whose tabs are repeated slots told apart by
 * their `key`; panels shown for their value, through their enter and exit; and an indicator
 * placed over the active tab. An uncontrolled root falls back to the first enabled tab when its
 * selection is disabled or missing (`TabsValueReconciler`).
 */
export const tabsPrimitive = /* @__PURE__ */ definePrimitive({
  name: 'tabs',
  options: tabsOptions,
  uses: [
    /* @__PURE__ */ rovingFocusRoot({
      slot: 'list',
      params: (state: TabsView, options: TabsFlags) => ({
        orientation: options.orientation,
        loopFocus: state.loopFocus,
        enableHomeAndEndKeys: true,
        disabledIndices: NO_INDICES,
      }),
    }),
    /* @__PURE__ */ rovingFocusSlots({
      slots: ['tab'],
      metadata: (_: TabsView, __: TabsFlags, props: TabsPartProps) => ({
        disabled: Boolean(props.disabled),
        id: props.id,
        value: props.value,
      }),
    }),
    /* @__PURE__ */ pressable({
      slot: 'tab',
      disabled: tabDisabled,
      native: (_: unknown, props: { nativeButton?: boolean | undefined }) =>
        props.nativeButton ?? true,
      focusableWhenDisabled: () => true,
      composite: () => true,
    }),
  ],
  state: () => ({
    tabMap: EMPTY_MAP as TabsMap,
    panelIds: EMPTY_MAP as ReadonlyMap<TabValue, string>,
    panelIndex: EMPTY_MAP as ReadonlyMap<unknown, number>,
    exiting: new Set<unknown>() as ReadonlySet<unknown>,
    entering: keyed<TabValue>(undefined),
    activationDirection: 'none' as TabActivationDirection,
    activateOnFocus: false as boolean,
    loopFocus: true as boolean,
    listElement: null as HTMLElement | null,
    measure: 0,
  }),
  api: (context) => createApi(context as never),
  slots: (slot) => ({
    root: slot({
      attrs: common,
      bind: (_, part) => part.api.attachRoot(),
      state: commonState,
    }),
    list: slot({
      props: {
        activateOnFocus: /* @__PURE__ */ opt.boolean({
          default: false,
          doc: 'Whether to automatically change the active tab on arrow key focus.\nOtherwise, tabs will be activated using <kbd>Enter</kbd> or <kbd>Space</kbd> key press.',
        }),
        loopFocus: /* @__PURE__ */ opt.boolean({
          default: true,
          doc: 'Whether to loop keyboard focus back to the first item\nwhen the end of the list is reached while using the arrow keys.',
        }),
      },
      attrs: {
        role: 'tablist',
        'aria-orientation': (_, options) =>
          options.orientation === 'vertical' ? 'vertical' : undefined,
        ...common,
      },
      bind: (el, part) => part.api.attachList(el as HTMLElement, part),
      state: commonState,
    }),
    tab: slot({
      props: {
        key,
        id,
        value: /* @__PURE__ */ opt.value<TabValue>({
          required: true,
          doc: 'The value of the Tab.',
        }),
        nativeButton: /* @__PURE__ */ opt.boolean({
          default: true,
          doc: 'Whether the component renders a native `<button>` element when replacing it\nvia the `render` prop.\nSet to `false` if the rendered element is not a button (for example, `<div>`).',
        }),
        disabled: /* @__PURE__ */ opt.boolean({
          doc: "Whether the Tab is disabled.\n\nIf a first Tab on a `<Tabs.List>` is disabled, it won't initially be selected.\nInstead, the next enabled Tab will be selected.\nHowever, it does not work like this during server-side rendering, as it is not known\nduring pre-rendering which Tabs are disabled.\nTo work around it, ensure that `defaultValue` or `value` on `<Tabs.Root>` is set to an enabled Tab's value.",
        }),
      },
      attrs: {
        role: 'tab',
        'aria-controls': (state, _, props) => state.panelIds.get(props.value),
        'aria-selected': (state, _, props) => String(isActive(state, props)),
        tabindex: (state, _, props) => (state.tabStop.is(props.key) ? '0' : '-1'),
        [ACTIVE_COMPOSITE_ITEM]: (state, _, props) => on(isActive(state, props)),
        'data-disabled': (_, __, props) => on(props.disabled),
        'data-active': (state, _, props) => on(isActive(state, props)),
        ...common,
      },
      on: {
        focus(event, { el, api, state, props }) {
          if (isActive(state, props) || props.disabled) return
          const tracker = trackers.get(el)
          if (
            shouldActivateTabOnFocus({
              activateOnFocus: state.activateOnFocus,
              pressing: tracker?.pressing ?? false,
              mainButton: tracker?.mainButton ?? false,
            })
          )
            api.select(props.value, event)
        },
        pointerdown(event, { el, state, props }) {
          if (isActive(state, props) || props.disabled) return
          trackers.get(el)?.onPointerDown({ button: event.button, currentTarget: el })
        },
      },
      press: ({ api, state, props }, event) => {
        // A secondary button's click (Firefox sends one) selects nothing, as React drops it.
        if ((event as MouseEvent).button === 2) return
        if (!isActive(state, props) && !props.disabled) api.select(props.value, event)
      },
      bind: (el, part) => part.api.attachTab(el as HTMLElement),
      state: (state, options, props) => ({
        disabled: Boolean(props.disabled),
        active: isActive(state, props),
        ...commonState(state, options),
      }),
    }),
    panel: slot({
      props: {
        key,
        id,
        value: /* @__PURE__ */ opt.value<TabValue>({
          required: true,
          doc: 'The value of the TabPanel. It will be shown when the Tab with the corresponding value is active.',
        }),
        keepMounted: /* @__PURE__ */ opt.boolean({
          default: false,
          doc: 'Whether to keep the HTML element in the DOM while the panel is hidden.',
        }),
      },
      attrs: {
        role: 'tabpanel',
        'aria-labelledby': (state, _, props) =>
          getTabIdByPanelValue(state.tabMap.values(), props.value),
        hidden: (state, _, props) => on(!isMounted(state, props)),
        tabindex: (state, _, props) => (isActive(state, props) ? '0' : '-1'),
        inert: (state, _, props) => on(!isActive(state, props)),
        'data-index': (state, _, props) => String(state.panelIndex.get(props.key) ?? -1),
        ...common,
        'data-hidden': (state, _, props) => on(!isMounted(state, props)),
        'data-starting-style': (state, _, props) => on(panelStatus(state, props) === 'starting'),
        'data-ending-style': (state, _, props) => on(panelStatus(state, props) === 'ending'),
      },
      present: (state, _, props) => Boolean(props.keepMounted) || isMounted(state, props),
      bind: (el, part) => part.api.attachPanel(el as HTMLElement, part),
      state: (state, options, props) => ({
        hidden: !isMounted(state, props),
        ...commonState(state, options),
        transitionStatus: panelStatus(state, props),
      }),
    }),
    indicator: slot({
      props: {
        renderBeforeHydration: /* @__PURE__ */ opt.boolean({
          default: false,
          doc: "Whether to render itself before React hydrates.\nThis minimizes the time that the indicator isn't visible after server-side rendering.",
        }),
      },
      attrs: {
        role: 'presentation',
        ...common,
        hidden: (state) => on(indicatorOf(state).hidden),
        style: (state) => {
          const { style } = indicatorOf(state)
          return style
            ? Object.entries(style)
                .map(([name, length]) => `${name}:${length}`)
                .join(';')
            : undefined
        },
      },
      present: (state) => state.value != null,
      bind: (el, part) => part.api.attachIndicator(el as HTMLElement),
      state: (state, options) => {
        const { activeTabPosition, activeTabSize } = indicatorOf(state)
        return { ...commonState(state, options), activeTabPosition, activeTabSize }
      },
    }),
  }),
})

/** The element each part renders as (`scripts/ui/gen-parts.ts`). */
export const tabsTags = {
  root: 'div',
  list: 'div',
  tab: 'button',
  panel: 'div',
  indicator: 'span',
} as const

const DIRECTION = 'Indicates the direction of the activation (based on the previous active tab).'
const ORIENTATION = 'Indicates the orientation of the tabs.'
const VALUE = { type: 'any' }
const COMMON_ATTRIBUTES = {
  'data-activation-direction': DIRECTION,
  'data-orientation': ORIENTATION,
  'data-pending': 'Present while a `valueChangeAction` run is pending or waiting.',
}
const ON_VALUE_CHANGE =
  "Callback invoked when new value is being set.\n\nThe event `reason` is `'none'` for user-initiated changes, such as a click\nor keyboard navigation; `'initial'` for the first automatic selection or\nfallback in uncontrolled roots when `defaultValue` is omitted or\n`undefined`, including when the implicit initial value is disabled or\nmissing; `'disabled'` for automatic fallback when the selected tab becomes\ndisabled in uncontrolled roots; or `'missing'` for automatic fallback when\nthe selected tab is removed, or when an explicit `defaultValue` never\nmatches a mounted tab in uncontrolled roots.\n\nFor automatic changes, the selected value can be `null` when no enabled Tab\nis available as a fallback.\n\nAutomatic changes cannot be canceled; calling `eventDetails.cancel()` for\n`'initial'`, `'disabled'`, or `'missing'` has no effect."
const cssVariable = (description: string) => ({ description, type: 'number' })
const side = (name: string) =>
  `Indicates the distance on the ${name} side from the parent's container if the tab is active.`

/** The text of the docs data (`scripts/ui/docs/primitive.ts`): what the descriptors cannot hold. */
export const tabsDocs = {
  component: 'Tabs',
  source: 'packages/ui-dom/src/tabs.ts',
  parts: {
    Indicator: {
      slot: 'indicator',
      export: 'TabsIndicator',
      description:
        'A visual indicator that can be styled to match the position of the currently active tab.\nRenders a `<span>` element.',
      attributes: COMMON_ATTRIBUTES,
      cssVariables: {
        '--active-tab-left': cssVariable(side('left')),
        '--active-tab-right': cssVariable(side('right')),
        '--active-tab-top': cssVariable(side('top')),
        '--active-tab-bottom': cssVariable(side('bottom')),
        '--active-tab-width': cssVariable('Indicates the width of the tab if it is active.'),
        '--active-tab-height': cssVariable('Indicates the height of the tab if it is active.'),
      },
    },
    List: {
      slot: 'list',
      export: 'TabsList',
      description: 'Groups the individual tab buttons.\nRenders a `<div>` element.',
      attributes: COMMON_ATTRIBUTES,
    },
    Panel: {
      slot: 'panel',
      export: 'TabsPanel',
      description:
        'A panel displayed when the corresponding tab is active.\nRenders a `<div>` element.',
      props: { value: VALUE },
      attributes: {
        'data-index': 'Indicates the index of the tab panel.',
        ...COMMON_ATTRIBUTES,
        'data-hidden': 'Present when the panel is hidden.',
        'data-starting-style': 'Present when the panel begins animating in.',
        'data-ending-style': 'Present when the panel is animating out.',
      },
    },
    Root: {
      slot: 'root',
      export: 'TabsRoot',
      description: 'Groups the tabs and the corresponding panels.\nRenders a `<div>` element.',
      options: true,
      props: {
        value: VALUE,
        defaultValue: {
          type: 'any',
          description:
            'The default value. Use when the component is not controlled.\nWhen the value is `null`, no Tab will be active.',
        },
        onValueChange: {
          type: '((value: any, eventDetails: TabsRootChangeEventDetails) => void)',
          description: ON_VALUE_CHANGE,
        },
        orientation: { type: 'Orientation' },
      },
      attributes: COMMON_ATTRIBUTES,
    },
    Tab: {
      slot: 'tab',
      export: 'TabsTab',
      description:
        'An individual interactive tab button that toggles the corresponding panel.\nRenders a `<button>` element.',
      props: { value: VALUE },
      attributes: {
        ...COMMON_ATTRIBUTES,
        'data-disabled': 'Present when the tab is disabled.',
        'data-active': 'Present when the tab is active.',
      },
      internal: ['data-composite-item-active'],
      accepted: ['id'],
    },
  },
}

/** The values the server HTML state space renders (`scripts/ui/ssr-html/ssr-html-derive.ts`). */
export const tabsSamples = {
  value: ['a', 'b', null],
  defaultValue: [undefined, 'c'],
}

export const tabsTree: PartTree = {
  component: 'Tabs',
  root: {
    part: 'Root',
    options: true,
    children: [
      {
        part: 'List',
        bind: { activateOnFocus: 'activateOnFocus' },
        children: [
          { part: 'Tab', props: { value: 'a' }, children: ['A'] },
          {
            part: 'Tab',
            props: { value: 'b' },
            bind: { disabled: 'itemDisabled' },
            children: ['B'],
          },
          { part: 'Tab', props: { value: 'c' }, children: ['C'] },
          { part: 'Indicator' },
        ],
      },
      {
        part: 'Panel',
        props: { value: 'a' },
        bind: { keepMounted: 'keepMounted' },
        children: ['a'],
      },
      {
        part: 'Panel',
        props: { value: 'b' },
        bind: { keepMounted: 'keepMounted' },
        children: ['b'],
      },
      {
        part: 'Panel',
        props: { value: 'c' },
        bind: { keepMounted: 'keepMounted' },
        children: ['c'],
      },
    ],
  },
}
