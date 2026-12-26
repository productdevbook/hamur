import { composingKey } from './popups/event'
import { autoUpdate } from '@floating-ui/dom'
import { isElement, isHTMLElement } from '@floating-ui/utils/dom'
import {
  REASONS,
  TOUR_COMPOSITE_ROLES,
  createChangeEventDetails,
  createTourStepChangeDetails,
  getAdjacentTourStepIndex,
  getSpotlightRect,
  getTourDirection,
  getTourDuplicateStepIdWarning,
  getTourDuplicateStepIds,
  getTourKeyAction,
  getTourStartStepId,
  getTourStepAfterListChange,
  getTourStepIndex,
  getTourStepInfo,
  getTourStepValue,
  isSameTourHole,
  isTourBoxEmpty,
  resolveSpotlightRadii,
  resolveTourMissingTarget,
} from '@hamur/ui-core'
import type {
  ChangeEventDetails,
  TourBox,
  TourHole,
  TourMissingTarget,
  TourOpenChangeReason,
  TourScrollTarget,
  TourSpotlightRadii,
  TourSpotlightRadius,
  TourStep,
  TourStepChangeEventDetails,
  TourStepChangeReason,
  TourViewport,
} from '@hamur/ui-core'
import { ownerDocument, ownerWindow } from '@hamur/ui-utils/owner'
import { activeElement, closest, contains, getTarget } from '@hamur/ui-utils/shadowDom'
import { warn } from '@hamur/ui-utils/warn'
import { isEditableTarget } from './editable-target'
import { getTrapEdgeTarget } from './popups/focusScope'
import { isTabbable, tabbable } from './popups/tabbable'
import type { FocusableElement } from './popups/tabbable'
import { Frame, Timeout } from './popups/timeout'

/**
 * The DOM glue of Tour (`docs/design/log/tour.md`): target and spotlight resolution in the root
 * node of the Portal's container, waiting with a `MutationObserver` until `targetTimeout`, the
 * missing-target policy, scroll into view, the hole measured in an `autoUpdate` callback, the
 * `aria-describedby` token on the target, the arrow keys, the Tab cycle through the target and the
 * step-change focus. The adapters hold the store and render what the view state says.
 */

export interface TourVirtualElement {
  getBoundingClientRect(): DOMRect
  contextElement?: Element | undefined
}

export type TourResolvedTarget = Element | TourVirtualElement

export type TourTarget =
  | string
  | Element
  | TourVirtualElement
  | { readonly current: Element | null }
  | (() => Element | TourVirtualElement | null | undefined)

export type DomTourStep = TourStep<unknown, unknown, unknown>

// ---------------------------------------------------------------------------------------------
// Targets
// ---------------------------------------------------------------------------------------------

/**
 * The node a selector is resolved in: the root node of the Portal's container, a `Document` or a
 * `ShadowRoot`.
 */
export function getTourTargetRoot(
  container: Node | null | undefined,
  fallback: Element | null,
): Document | ShadowRoot {
  const root = container?.getRootNode?.()
  if (root && (root.nodeType === 9 || (root.nodeType === 11 && 'host' in root))) {
    return root as Document | ShadowRoot
  }
  return ownerDocument(fallback)
}

function isVirtualElement(value: unknown): value is TourVirtualElement {
  return (
    value != null &&
    typeof value === 'object' &&
    typeof (value as TourVirtualElement).getBoundingClientRect === 'function'
  )
}

function toResolved(value: unknown): TourResolvedTarget | null {
  if (isElement(value)) {
    return value.isConnected ? value : null
  }
  return isVirtualElement(value) ? value : null
}

/** Reads a target once: a selector, an element, a virtual element, a ref or a getter. */
export function resolveTourTarget(
  target: unknown,
  root: Document | ShadowRoot,
): TourResolvedTarget | null {
  if (target == null) {
    return null
  }
  if (typeof target === 'string') {
    try {
      return root.querySelector(target)
    } catch {
      return null
    }
  }
  if (typeof target === 'function') {
    return toResolved((target as () => unknown)())
  }
  if (isElement(target) || isVirtualElement(target)) {
    return toResolved(target)
  }
  if (typeof target === 'object' && 'current' in (target as object)) {
    return toResolved((target as { current: unknown }).current)
  }
  return null
}

export function scrollTourTarget(target: TourResolvedTarget | null, option: TourScrollTarget) {
  if (!isElement(target) || option === false) {
    return
  }
  if (typeof option === 'function') {
    option(target)
    return
  }
  if (typeof target.scrollIntoView === 'function') {
    target.scrollIntoView(option === true ? { block: 'nearest', inline: 'nearest' } : option)
  }
}

// ---------------------------------------------------------------------------------------------
// Measuring
// ---------------------------------------------------------------------------------------------

function isHidden(target: TourResolvedTarget) {
  if (isElement(target) && target.getClientRects().length === 0) {
    return true
  }
  return isTourBoxEmpty(getBox(target))
}

function getBox(target: TourResolvedTarget): TourBox {
  const rect = target.getBoundingClientRect()
  return { left: rect.left, top: rect.top, right: rect.right, bottom: rect.bottom }
}

export function getTourViewport(doc: Document): TourViewport {
  const win = doc.defaultView
  return {
    width: doc.documentElement.clientWidth || win?.innerWidth || 0,
    height: doc.documentElement.clientHeight || win?.innerHeight || 0,
  }
}

const CORNERS = [
  ['topLeft', 'border-top-left-radius'],
  ['topRight', 'border-top-right-radius'],
  ['bottomRight', 'border-bottom-right-radius'],
  ['bottomLeft', 'border-bottom-left-radius'],
] as const

/** Each corner's computed horizontal radius in px, a percentage resolved against `width`. */
export function readTourAutoRadii(element: Element, width: number): TourSpotlightRadii {
  const style = ownerWindow(element).getComputedStyle(element)
  const radii = { topLeft: 0, topRight: 0, bottomRight: 0, bottomLeft: 0 }
  for (const [key, property] of CORNERS) {
    const horizontal = style.getPropertyValue(property).trim().split(/\s+/)[0] ?? ''
    const value = parseFloat(horizontal)
    if (Number.isFinite(value)) {
      radii[key] = horizontal.endsWith('%') ? (value * width) / 100 : value
    }
  }
  return radii
}

export interface TourMeasurement {
  centered: boolean
  hole: TourHole | null
}

function getTargetDocument(target: TourResolvedTarget | null) {
  if (!target) {
    return null
  }
  return ownerDocument(isElement(target) ? target : (target.contextElement ?? null))
}

/**
 * Whether the step is centered (no target, or a zero-size or hidden one) and the hole: the
 * spotlight element's box grown by `padding` and clamped to the viewport, with its radii.
 */
export function measureTourSpotlight(
  target: TourResolvedTarget | null,
  spotlight: TourResolvedTarget | null,
  padding: number,
  radius: TourSpotlightRadius,
): TourMeasurement {
  if (!target || isHidden(target)) {
    return { centered: true, hole: null }
  }
  if (!spotlight) {
    return { centered: false, hole: null }
  }
  const box = getBox(spotlight)
  if (isHidden(spotlight)) {
    return { centered: false, hole: null }
  }
  const contextElement = isElement(spotlight) ? spotlight : (spotlight.contextElement ?? null)
  const rect = getSpotlightRect(box, padding, getTourViewport(ownerDocument(contextElement)))
  const auto =
    radius === 'auto' && isElement(spotlight)
      ? readTourAutoRadii(spotlight, box.right - box.left)
      : undefined
  return {
    centered: false,
    hole: { rect, radii: resolveSpotlightRadii(radius, rect, padding, auto) },
  }
}

// ---------------------------------------------------------------------------------------------
// aria-describedby
// ---------------------------------------------------------------------------------------------

const describedBy = new WeakMap<Element, Map<string, { count: number; owned: boolean }>>()

function getTokens(element: Element) {
  return (element.getAttribute('aria-describedby') ?? '').split(/\s+/).filter(Boolean)
}

/**
 * Adds `token` to the element's `aria-describedby` beside the tokens already there. Counted per
 * element, so a second add of the same token is kept until both are removed.
 */
export function addTourDescribedBy(element: Element, token: string) {
  let tokens = describedBy.get(element)
  if (!tokens) {
    tokens = new Map()
    describedBy.set(element, tokens)
  }
  const entry = tokens.get(token)
  if (entry) {
    entry.count += 1
    return
  }
  const current = getTokens(element)
  const owned = !current.includes(token)
  if (owned) {
    element.setAttribute('aria-describedby', [...current, token].join(' '))
  }
  tokens.set(token, { count: 1, owned })
}

/** Removes a token added with `addTourDescribedBy`, leaving every other token. */
export function removeTourDescribedBy(element: Element, token: string) {
  const tokens = describedBy.get(element)
  const entry = tokens?.get(token)
  if (!tokens || !entry) {
    return
  }
  entry.count -= 1
  if (entry.count > 0) {
    return
  }
  tokens.delete(token)
  if (!entry.owned) {
    return
  }
  const rest = getTokens(element).filter((value) => value !== token)
  if (rest.length > 0) {
    element.setAttribute('aria-describedby', rest.join(' '))
  } else {
    element.removeAttribute('aria-describedby')
  }
}

// ---------------------------------------------------------------------------------------------
// Keys and focus
// ---------------------------------------------------------------------------------------------

const NON_TEXT_INPUT_TYPES = [
  'button',
  'checkbox',
  'color',
  'file',
  'hidden',
  'image',
  'reset',
  'submit',
]

export function isTourEditableTarget(target: Element | null) {
  if (!target) {
    return false
  }
  if ((target as HTMLElement).isContentEditable === true) {
    return true
  }
  const owner = ownerDocument(target).createElement('div')
  return isEditableTarget(target, owner, { allowInputTypes: NON_TEXT_INPUT_TYPES })
}

/** Whether the element or an ancestor up to `boundary` is a composite widget. */
export function isTourCompositeTarget(target: Element | null, boundary: Element | null) {
  let node: Element | null = target
  while (node) {
    const role = node.getAttribute('role')
    if (role && TOUR_COMPOSITE_ROLES.includes(role)) {
      return true
    }
    if (node === boundary) {
      return false
    }
    node = node.parentElement ?? (closest(node.parentNode, '*') as Element | null)
    if (node && boundary && !contains(boundary, node)) {
      return false
    }
  }
  return false
}

/** Popover's `initialFocus` shape; the Popup's function also receives `{ step, index }`. */
export type TourInitialFocus =
  | boolean
  | { readonly current: HTMLElement | null }
  | ((openType: any, info?: any) => void | boolean | HTMLElement | null)

/**
 * The element to focus on open and on a step change: the step's `initialFocus` when set, else the
 * Popup's (called with `{ step, index }`), else the Popup. `false` means focus does not move.
 */
export function resolveTourInitialFocus(
  stepFocus: TourInitialFocus | undefined,
  popupFocus: TourInitialFocus | undefined,
  openType: string,
  info: { step: unknown; index: number },
  popup: HTMLElement | null,
): HTMLElement | null | false {
  let result: void | boolean | HTMLElement | null | { readonly current: HTMLElement | null }
  if (stepFocus !== undefined) {
    result = typeof stepFocus === 'function' ? stepFocus(openType) : stepFocus
  } else if (popupFocus !== undefined) {
    result = typeof popupFocus === 'function' ? popupFocus(openType, info) : popupFocus
  } else {
    result = true
  }
  if (result === undefined || result === false) {
    return false
  }
  if (result === true || result === null) {
    return popup
  }
  if (isHTMLElement(result)) {
    return result
  }
  return (result as { current: HTMLElement | null }).current ?? popup
}

function isInPortal(element: Element) {
  return (
    element.hasAttribute('data-base-ui-focus-guard') ||
    closest(element, '[data-base-ui-portal]') != null
  )
}

/** The tabbable before or after `element` in document order, outside it and outside portals. */
function getTabbableBeside(element: Element, direction: 1 | -1): FocusableElement | null {
  const list = tabbable(ownerDocument(element).body).filter(
    (candidate) => !contains(element, candidate) && !isInPortal(candidate),
  )
  const following = 4
  const preceding = 2
  if (direction === 1) {
    return list.find((candidate) => element.compareDocumentPosition(candidate) & following) ?? null
  }
  for (let i = list.length - 1; i >= 0; i -= 1) {
    if (element.compareDocumentPosition(list[i]) & preceding) {
      return list[i]
    }
  }
  return null
}

// ---------------------------------------------------------------------------------------------
// Controller
// ---------------------------------------------------------------------------------------------

export interface TourViewState {
  /** The step on screen, kept through the exit transition. */
  shownStepId: string | null
  /** Waiting for the requested step's target. */
  resolving: boolean
  target: TourResolvedTarget | null
  spotlightElement: TourResolvedTarget | null
  centered: boolean
  hole: TourHole | null
  /** The viewport the hole was measured in; the cut-out path spans it. */
  viewport: TourViewport
  direction: 'next' | 'previous' | undefined
  /** The last move came from scroll, resize or layout, not a step change. */
  instant: boolean
}

export const INITIAL_TOUR_VIEW_STATE: TourViewState = {
  shownStepId: null,
  resolving: false,
  target: null,
  spotlightElement: null,
  centered: false,
  hole: null,
  viewport: { width: 0, height: 0 },
  direction: undefined,
  instant: false,
}

export interface TourControllerParams {
  steps: readonly DomTourStep[]
  open: boolean
  mounted: boolean
  /** The controlled `step`, else the uncontrolled one. */
  requestedStepId: string | null
  /** Whether `step` is controlled. */
  controlled: boolean
  defaultStep: string | undefined
  /** The root node of the Portal's container, once the Portal has rendered. */
  targetRoot: Document | ShadowRoot | null
  targetTimeout: number
  missingTarget: TourMissingTarget
  spotlightPadding: number
  spotlightRadius: TourSpotlightRadius
  keyboardNavigation: boolean
  describeTarget: boolean
  modal: boolean | 'trap-focus'
  direction: 'ltr' | 'rtl'
  descriptionId: string | undefined
  popupElement: HTMLElement | null
  positionerElement: HTMLElement | null
  triggerElement: Element | null
  /** The popup store's set of elements that count as inside for outside presses and focus. */
  insideElements: Set<Element>
  view: TourViewState
  setView(changes: Partial<TourViewState>): void
  /** Writes the uncontrolled step. */
  setStep(id: string): void
  onStepChange(id: string, details: TourStepChangeEventDetails): void
  setOpen(open: boolean, details: ChangeEventDetails<TourOpenChangeReason>): void
}

interface Pending {
  id: string
  timeout: Timeout
  frame: Frame
  observer: MutationObserver | null
  retry(step: DomTourStep): void
}

/**
 * Runs a tour on top of the popup store: the step requests and their cancelable `onStepChange`,
 * resolution and waiting, the view state the parts render, and the listeners. `sync()` and
 * `syncSteps()` run after every commit; `dispose()` removes everything.
 */
export class TourController {
  private pending: Pending | null = null
  private travel: 1 | -1 = 1
  private failedId: string | null = null
  private focusedBeforeOpen: Element | null = null
  private listeners: AbortController | null = null
  private listenerDocument: Document | null = null
  private described: { element: Element; token: string } | null = null
  private inside: Element[] = []
  private measured: {
    reference: TourResolvedTarget
    floating: HTMLElement
    stop: () => void
  } | null = null
  private previousSteps: readonly DomTourStep[] | null = null

  constructor(private getParams: () => TourControllerParams) {}

  /** Calls `onStepChange` and, unless canceled, writes the uncontrolled step. */
  requestStep(
    id: string,
    reason: TourStepChangeReason,
    event?: Event | undefined,
    trigger?: Element | undefined,
  ) {
    const { steps, view, requestedStepId, controlled } = this.getParams()
    const info = getTourStepInfo(steps, id)
    if (info.index === -1) {
      return false
    }
    const from = getTourStepIndex(steps, view.shownStepId ?? requestedStepId)
    const details = createTourStepChangeDetails(reason, info.index, info.count, event, trigger)
    this.getParams().onStepChange(id, details)
    if (details.isCanceled) {
      return false
    }
    this.travel = from !== -1 && info.index < from ? -1 : 1
    this.failedId = null
    if (!controlled) {
      this.getParams().setStep(id)
    }
    return true
  }

  /** Moves to the next step; on the last step closes with `complete` unless `closeOnLast` is off. */
  next(reason: TourStepChangeReason, event?: Event | undefined, closeOnLast = true): boolean {
    const { steps, view } = this.getParams()
    if (view.resolving || view.shownStepId == null) {
      return false
    }
    const index = getTourStepIndex(steps, view.shownStepId)
    const next = getAdjacentTourStepIndex(steps, index, 1)
    if (next === -1) {
      if (closeOnLast && index !== -1) {
        this.getParams().setOpen(false, createChangeEventDetails(REASONS.complete, event))
        return true
      }
      return false
    }
    return this.requestStep(steps[next].id, reason, event)
  }

  previous(reason: TourStepChangeReason, event?: Event | undefined) {
    const { steps, view } = this.getParams()
    if (view.resolving || view.shownStepId == null) {
      return false
    }
    const previous = getAdjacentTourStepIndex(steps, getTourStepIndex(steps, view.shownStepId), -1)
    if (previous === -1) {
      return false
    }
    return this.requestStep(steps[previous].id, reason, event)
  }

  goTo(id: string, reason: TourStepChangeReason, event?: Event | undefined) {
    const { requestedStepId } = this.getParams()
    if (id === requestedStepId) {
      return false
    }
    return this.requestStep(id, reason, event)
  }

  /**
   * Runs before an opening reaches `onOpenChange`: the step it starts at, and `onStepChange` with
   * the opening's reason when that differs from the current step.
   */
  prepareOpen(
    requested: string | null | undefined,
    reason: TourStepChangeReason,
    event?: Event | undefined,
    trigger?: Element | undefined,
  ) {
    const { steps, controlled, requestedStepId, defaultStep } = this.getParams()
    const start = getTourStartStepId(steps, {
      requested,
      controlled: controlled ? requestedStepId : undefined,
      defaultStep,
    })
    if (start != null && start !== requestedStepId) {
      this.requestStep(start, reason, event, trigger)
    }
    this.travel = 1
    this.failedId = null
    const params = this.getParams()
    this.focusedBeforeOpen = activeElement(
      ownerDocument(trigger ?? params.triggerElement ?? params.popupElement ?? null),
    )
  }

  /**
   * Popover's return focus, unless it has nowhere to go: with no connected trigger and the
   * element focused before the opening gone, a connected Trigger of the tour gets focus.
   */
  getReturnFocus(triggers: Iterable<Element>): true | HTMLElement {
    const before = this.focusedBeforeOpen
    if (
      this.getParams().triggerElement?.isConnected ||
      (before?.isConnected && before !== ownerDocument(before).body)
    ) {
      return true
    }
    for (const trigger of triggers) {
      if (isHTMLElement(trigger) && trigger.isConnected) {
        return trigger
      }
    }
    return true
  }

  /** The `steps` list changed: keep the shown id, move on, or close with `none`. */
  syncSteps() {
    const params = this.getParams()
    const previous = this.previousSteps
    if (previous === params.steps) {
      return
    }
    this.previousSteps = params.steps
    if (process.env.NODE_ENV !== 'production') {
      const duplicates = getTourDuplicateStepIds(params.steps)
      if (duplicates.length > 0) {
        warn(getTourDuplicateStepIdWarning(duplicates))
      }
    }
    const shown = params.view.shownStepId
    if (!previous || !params.open || shown == null) {
      return
    }
    if (getTourStepIndex(params.steps, shown) !== -1) {
      return
    }
    const next = getTourStepAfterListChange(previous, params.steps, shown)
    if (next == null) {
      this.cancelPending()
      params.setOpen(false, createChangeEventDetails(REASONS.none))
      return
    }
    this.requestStep(next, REASONS.none)
  }

  /** Runs after every commit: resolution, the inside set, the token, the hole and the listeners. */
  sync() {
    const params = this.getParams()
    this.syncListeners(params)

    if (!params.open) {
      this.cancelPending()
      if (params.view.resolving) {
        params.setView({ resolving: false })
      }
    } else if (params.mounted) {
      this.syncResolution(params)
    }

    const current = this.getParams()
    this.syncInside(current)
    this.syncDescribedBy(current)
    this.syncMeasure(current)
  }

  private syncResolution(params: TourControllerParams) {
    const { steps, requestedStepId, view } = params
    const index = getTourStepIndex(steps, requestedStepId)
    if (index === -1) {
      this.cancelPending()
      if (view.resolving) {
        params.setView({ resolving: false })
      }
      if (steps.length === 0) {
        params.setOpen(false, createChangeEventDetails(REASONS.none))
      }
      return
    }
    if (requestedStepId === view.shownStepId) {
      if (this.pending) {
        this.cancelPending()
        params.setView({ resolving: false })
      }
      return
    }
    if (this.pending?.id === requestedStepId) {
      this.pending.retry(steps[index])
      return
    }
    if (requestedStepId === this.failedId) {
      return
    }
    if (params.controlled && view.shownStepId != null) {
      this.travel = index < getTourStepIndex(steps, view.shownStepId) ? -1 : 1
    }
    this.resolve(index)
  }

  private getRoot(params: TourControllerParams) {
    return params.targetRoot ?? getTourTargetRoot(null, params.triggerElement)
  }

  private resolve(index: number) {
    this.cancelPending()
    const params = this.getParams()
    let step = params.steps[index]
    const root = this.getRoot(params)

    const attempt = (final: boolean) => {
      const target = step.target == null ? null : resolveTourTarget(step.target, root)
      if (step.target != null && !target) {
        return false
      }
      let spotlight: TourResolvedTarget | null = null
      if (step.spotlight == null) {
        spotlight = target
      } else if (step.spotlight !== false) {
        spotlight = resolveTourTarget(step.spotlight, root)
        if (!spotlight && !final) {
          return false
        }
      }
      this.show(step, target, spotlight)
      return true
    }

    if (attempt(false)) {
      return
    }
    const timeout = getTourStepValue(step.targetTimeout, params.targetTimeout)
    if (timeout <= 0) {
      if (!attempt(true)) {
        this.missing(index)
      }
      return
    }

    const pending: Pending = {
      id: step.id,
      timeout: new Timeout(),
      frame: new Frame(),
      observer: null,
      retry(next) {
        step = next
        attempt(false)
      },
    }
    this.pending = pending
    const MutationObserverCtor = (root.ownerDocument ?? (root as Document)).defaultView
      ?.MutationObserver
    if (MutationObserverCtor) {
      pending.observer = new MutationObserverCtor(() => {
        pending.frame.request(() => {
          if (this.pending === pending) {
            attempt(false)
          }
        })
      })
      pending.observer.observe(root, { childList: true, subtree: true })
    }
    pending.timeout.start(timeout, () => {
      const current = getTourStepIndex(this.getParams().steps, step.id)
      if (this.pending === pending && current !== -1 && !attempt(true)) {
        this.missing(current)
      }
    })
    if (params.view.shownStepId != null && !params.view.resolving) {
      params.setView({ resolving: true })
    }
  }

  private missing(index: number) {
    this.cancelPending()
    const params = this.getParams()
    const step = params.steps[index]
    const policy = getTourStepValue(step.missingTarget, params.missingTarget)
    const action = resolveTourMissingTarget(params.steps, index, this.travel, policy)

    if (action.type === 'center') {
      this.show(step, null, null)
      return
    }
    if (action.type === 'close') {
      this.failedId = step.id
      if (params.view.resolving) {
        params.setView({ resolving: false })
      }
      params.setOpen(false, createChangeEventDetails(REASONS.targetMissing))
      return
    }
    if (action.type === 'keep') {
      this.failedId = step.id
      params.setView({ resolving: false })
      if (!params.controlled && params.view.shownStepId != null) {
        params.setStep(params.view.shownStepId)
      }
      return
    }
    const accepted = this.requestStep(params.steps[action.index].id, REASONS.targetMissing)
    if (!accepted) {
      this.show(step, null, null)
      return
    }
    this.failedId = step.id
  }

  private show(
    step: DomTourStep,
    target: TourResolvedTarget | null,
    spotlight: TourResolvedTarget | null,
  ) {
    this.cancelPending()
    this.failedId = null
    const params = this.getParams()
    scrollTourTarget(target, getTourStepValue<TourScrollTarget>(step.scrollTarget, true))
    const { centered, hole } = measureTourSpotlight(
      target,
      spotlight,
      getTourStepValue(step.spotlightPadding, params.spotlightPadding),
      getTourStepValue(step.spotlightRadius, params.spotlightRadius),
    )
    const doc = getTargetDocument(target)
    params.setView({
      shownStepId: step.id,
      resolving: false,
      target,
      spotlightElement: spotlight,
      centered,
      hole,
      viewport: doc ? getTourViewport(doc) : params.view.viewport,
      direction: getTourDirection(params.steps, params.view.shownStepId, step.id),
      instant: false,
    })
  }

  private cancelPending() {
    const pending = this.pending
    if (!pending) {
      return
    }
    this.pending = null
    pending.timeout.clear()
    pending.frame.cancel()
    pending.observer?.disconnect()
  }

  private syncInside(params: TourControllerParams) {
    const { view } = params
    const next = params.open
      ? [view.target, view.spotlightElement].filter((element): element is Element =>
          isElement(element),
        )
      : []
    if (
      next.length === this.inside.length &&
      next.every((element, i) => element === this.inside[i])
    ) {
      return
    }
    this.inside.forEach((element) => params.insideElements.delete(element))
    next.forEach((element) => params.insideElements.add(element))
    this.inside = next
  }

  private syncDescribedBy(params: TourControllerParams) {
    const { view, descriptionId } = params
    const element =
      params.open && params.describeTarget && descriptionId && isElement(view.target)
        ? view.target
        : null
    const current = this.described
    if (current && element === current.element && descriptionId === current.token) {
      return
    }
    if (current) {
      removeTourDescribedBy(current.element, current.token)
      this.described = null
    }
    if (element && descriptionId) {
      addTourDescribedBy(element, descriptionId)
      this.described = { element, token: descriptionId }
    }
  }

  private syncMeasure(params: TourControllerParams) {
    const { view } = params
    const reference = params.open ? (view.spotlightElement ?? view.target) : null
    const floating = params.positionerElement
    const current = this.measured
    if (current && current.reference === reference && current.floating === floating) {
      return
    }
    current?.stop()
    this.measured = null
    if (!reference || !floating) {
      return
    }
    const stop = autoUpdate(reference, floating, () => this.measure(), {
      elementResize: typeof ResizeObserver !== 'undefined',
      layoutShift: typeof IntersectionObserver !== 'undefined',
    })
    this.measured = { reference, floating, stop }
  }

  /** Re-measures the hole; a change here is a move by scroll, resize or layout. */
  measure() {
    const params = this.getParams()
    const { view, steps } = params
    const step = steps[getTourStepIndex(steps, view.shownStepId)]
    if (!step) {
      return
    }
    const { centered, hole } = measureTourSpotlight(
      view.target,
      view.spotlightElement,
      getTourStepValue(step.spotlightPadding, params.spotlightPadding),
      getTourStepValue(step.spotlightRadius, params.spotlightRadius),
    )
    const doc = getTargetDocument(view.target)
    const viewport = doc ? getTourViewport(doc) : view.viewport
    if (
      centered !== view.centered ||
      !isSameTourHole(hole, view.hole) ||
      viewport.width !== view.viewport.width ||
      viewport.height !== view.viewport.height
    ) {
      params.setView({ centered, hole, viewport, instant: true })
    }
  }

  private syncListeners(params: TourControllerParams) {
    const doc = params.popupElement ? ownerDocument(params.popupElement) : null
    if (doc === this.listenerDocument) {
      return
    }
    this.listeners?.abort()
    this.listeners = null
    this.listenerDocument = doc
    if (!doc) {
      return
    }
    const controller = new AbortController()
    this.listeners = controller
    doc.addEventListener('keydown', this.handleKeyDown, { signal: controller.signal })
  }

  private handleKeyDown = (event: KeyboardEvent) => {
    const params = this.getParams()
    if (!params.open || params.view.shownStepId == null) {
      return
    }
    if (event.key === 'Tab') {
      this.handleTab(event, params)
      return
    }
    if (!params.keyboardNavigation || params.view.resolving) {
      return
    }
    const eventTarget = getTarget(event) as Element | null
    const popup = params.popupElement
    const targetElement = isElement(params.view.target) ? params.view.target : null
    let boundary: Element | null = null
    if (contains(popup, eventTarget)) {
      boundary = popup
    } else if (contains(targetElement, eventTarget)) {
      boundary = targetElement
    }
    if (!boundary) {
      return
    }
    const action = getTourKeyAction(event.key, params.direction, {
      editable: isTourEditableTarget(eventTarget),
      composite: isTourCompositeTarget(eventTarget, boundary),
      defaultPrevented: event.defaultPrevented,
      composing: composingKey(event),
    })
    if (!action) {
      return
    }
    const moved =
      action === 'next'
        ? this.next(REASONS.keyboard, event, false)
        : this.previous(REASONS.keyboard, event)
    if (moved) {
      event.preventDefault()
    }
  }

  /**
   * Trapped (`modal` `true` or `'trap-focus'`), Tab cycles the popup and the target. Not trapped,
   * Tab out of the popup goes to the tabbable after the target.
   */
  private handleTab(event: KeyboardEvent, params: TourControllerParams) {
    const popup = params.popupElement
    const target = params.view.target
    if (event.defaultPrevented || !popup || !isElement(target)) {
      return
    }
    const doc = ownerDocument(popup)
    const active = activeElement(doc)
    const inPopup = contains(popup, active)
    const inTarget = !inPopup && contains(target, active)
    if (!inPopup && !inTarget) {
      return
    }
    const backward = event.shiftKey
    const popupList = tabbable(popup)
    const targetList: FocusableElement[] = [
      ...(isTabbable(target) ? [target as FocusableElement] : []),
      ...tabbable(target),
    ]
    const atPopupEdge = backward
      ? active === popup || popupList.length === 0 || active === popupList[0]
      : popupList.length === 0 || active === popupList[popupList.length - 1]

    let next: FocusableElement | HTMLElement | null | undefined = null
    if (params.modal !== false) {
      if (targetList.length === 0) {
        return
      }
      next = getTrapEdgeTarget([popup, target], active, backward)
    } else if (inPopup && atPopupEdge) {
      next = backward
        ? (targetList[targetList.length - 1] ?? getTabbableBeside(target, -1))
        : getTabbableBeside(target, 1)
    }
    if (next && next !== active) {
      event.preventDefault()
      next.focus()
    }
  }

  /** Moves focus for a step change; the Popup gets it without scrolling. */
  focusStep(element: HTMLElement | null | false) {
    if (!element) {
      return
    }
    element.focus({ preventScroll: element === this.getParams().popupElement })
  }

  dispose() {
    this.cancelPending()
    this.listeners?.abort()
    this.listeners = null
    this.listenerDocument = null
    this.measured?.stop()
    this.measured = null
    if (this.described) {
      removeTourDescribedBy(this.described.element, this.described.token)
      this.described = null
    }
    const params = this.getParams()
    this.inside.forEach((element) => params.insideElements.delete(element))
    this.inside = []
  }
}
