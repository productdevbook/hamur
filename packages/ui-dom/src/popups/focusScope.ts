import { ownerDocument, ownerWindow } from '@hamur/ui-utils/owner'
import { activeElement, closest, contains, getTarget } from '@hamur/ui-utils/shadowDom'
import { getNodeName } from '@floating-ui/utils/dom'
import { perDocument } from './documentState'
import { isVirtualClick } from './event'
import { focusable, isTabbable, tabbable } from './tabbable'
import type { FocusableElement } from './tabbable'
import type { Frame } from './timeout'
import type { RefLike } from './types'

/**
 * The trap half of focus management, shared by `FocusManager` (the popups), `TourController` and
 * `FocusTrapController` (decision 54, `docs/design/log/focus-trap.md`).
 */

export type InteractionType = 'mouse' | 'touch' | 'pen' | 'keyboard' | ''
export type FocusTarget = boolean | RefLike<HTMLElement | null>
export type FocusOption =
  | FocusTarget
  | ((interactionType: InteractionType) => boolean | HTMLElement | null | void)

const FOCUS_GUARD_ATTRIBUTE = 'data-base-ui-focus-guard'

export function resolveRef<T extends Element>(target: T | RefLike<T | null> | null | undefined) {
  return (target != null && 'current' in target ? target.current : target) as T | null | undefined
}

// ---------------------------------------------------------------------------------------------
// Focus history
// ---------------------------------------------------------------------------------------------

const historyOf = /* @__PURE__ */ perDocument((): WeakRef<Element>[] => [])

export function clearDisconnectedPreviouslyFocusedElements() {
  if (typeof document !== 'undefined') clearHistory(document)
}

export function clearHistory(doc: Document) {
  const entries = historyOf(doc)
  for (let i = entries.length - 1; i >= 0; i--) {
    const element = entries[i].deref()
    if (!element?.isConnected || element.ownerDocument !== doc) entries.splice(i, 1)
  }
}

export function addPreviouslyFocusedElement(element: Element | null | undefined) {
  if (!element || getNodeName(element) === 'body') return
  const doc = element.ownerDocument
  clearHistory(doc)
  const entries = historyOf(doc)
  entries.push(new WeakRef(element))
  if (entries.length > 20) entries.shift()
}

export function getPreviouslyFocusedElement(skipHidden?: boolean) {
  return typeof document === 'undefined' ? undefined : previousFocus(document, skipHidden)
}

export function previousFocus(doc: Document, skipHidden = false) {
  const entries = historyOf(doc)
  for (let i = entries.length - 1; i >= 0; i--) {
    const element = availableReturnTarget(entries[i].deref(), doc)
    if (element && (!skipHidden || !closest(element, '[hidden],[data-base-ui-inert]')))
      return element
  }
  return undefined
}

// ---------------------------------------------------------------------------------------------
// Interaction type
// ---------------------------------------------------------------------------------------------

export function getInteractionType(
  event: Event,
  lastInteractionType?: InteractionType,
): InteractionType {
  const win = ownerWindow(getTarget(event))
  if (event instanceof win.KeyboardEvent) {
    return 'keyboard'
  }
  if (event instanceof win.FocusEvent) {
    // Focus events can be caused by a preceding pointer interaction (e.g., focusout on outside press).
    // Prefer the last known pointer type if provided, else treat as keyboard.
    return lastInteractionType || 'keyboard'
  }
  if ('pointerType' in event) {
    // A trusted click without a pointerType is keyboard/AT; only synthesized
    // clicks (e.g. a test harness) pair an empty pointerType with a click count.
    return (
      (event.pointerType as InteractionType) ||
      (isVirtualClick(event as PointerEvent) ? 'keyboard' : lastInteractionType || 'mouse')
    )
  }
  if ('touches' in event) {
    return 'touch'
  }
  if (event instanceof win.MouseEvent) {
    // onClick events may not contain pointer events, and will fall through to here
    return lastInteractionType || (event.detail === 0 ? 'keyboard' : 'mouse')
  }
  return ''
}

// ---------------------------------------------------------------------------------------------
// initialFocus / finalFocus
// ---------------------------------------------------------------------------------------------

/**
 * Resolves an `initialFocus` or `finalFocus` value: `false` moves nothing (`false`, `undefined`),
 * `true` takes the default target (`true`, `null`, an empty ref), otherwise the element.
 */
export function resolveFocusOption(
  option: FocusOption | undefined,
  interactionType: InteractionType,
): boolean | HTMLElement {
  const resolved = typeof option === 'function' ? option(interactionType) : option
  if (resolved === undefined || resolved === false) {
    return false
  }
  if (resolved === null || resolved === true) {
    return true
  }
  return resolveRef(resolved) || true
}

function isFocusGuard(element: Element) {
  return element.hasAttribute(FOCUS_GUARD_ATTRIBUTE)
}

/**
 * The tabbables of a trap container in DOM order, without focus guards. `own` puts the container
 * first when it is tabbable itself (a container outside the trap's subtree, such as Tour's target).
 */
export function getTrapTabbables(
  container: Element,
  own = false,
  skipGuards = true,
): FocusableElement[] {
  const list = tabbable(container)
  const filtered = skipGuards ? list.filter((element) => !isFocusGuard(element)) : list
  return own && isTabbable(container) ? [container as FocusableElement, ...filtered] : filtered
}

/**
 * The default initial focus target: with `autofocus`, the first focusable descendant carrying
 * the attribute; else the first tabbable; else the container.
 */
export function getInitialFocusTarget(
  container: HTMLElement,
  options: { autofocus?: boolean; skipGuards?: boolean } = {},
): FocusableElement {
  if (options.autofocus) {
    const autofocused = focusable(container).find(
      (element) => element.hasAttribute('autofocus') && !isFocusGuard(element),
    )
    if (autofocused) {
      return autofocused
    }
  }
  return getTrapTabbables(container, false, options.skipGuards ?? false)[0] || container
}

/** `element` if it is tabbable, else its first tabbable descendant, else `element` itself. */
export function getFirstTabbableElement(container: Element | null) {
  if (!container) {
    return null
  }

  if (isTabbable(container)) {
    return container
  }

  return tabbable(container)[0] || container
}

function availableReturnTarget(element: Element | null | undefined, doc: Document) {
  return element?.isConnected &&
    element.ownerDocument === doc &&
    !element.matches(':disabled') &&
    getNodeName(element) !== 'body'
    ? element
    : null
}

/**
 * The default return focus target: the preferred element (a popup's reference) or the element
 * focused before, in the given order, each only while connected; else the focus history.
 */
export function getReturnFocusTarget(
  preferred: Element | null | undefined,
  previous: Element | null | undefined,
  preferPrevious: boolean,
): Element | null {
  const doc =
    preferred?.ownerDocument ??
    previous?.ownerDocument ??
    (typeof document === 'undefined' ? null : document)
  return doc && returnFocusIn(doc, preferred, previous, preferPrevious)
}

export function returnFocusIn(
  doc: Document,
  preferred: Element | null | undefined,
  previous: Element | null | undefined,
  preferPrevious: boolean,
): Element | null {
  const preferredElement = availableReturnTarget(preferred, doc)
  const previousElement = availableReturnTarget(previous, doc)

  const target = preferPrevious
    ? previousElement || preferredElement
    : preferredElement || previousElement

  return target || previousFocus(doc) || null
}

/** Returns focus without scrolling, showing the focus ring after a keyboard action. */
export function focusReturnTarget(element: HTMLElement, interactionType: InteractionType) {
  const focusOptions: FocusOptions = { preventScroll: true }
  if (interactionType === 'keyboard') {
    focusOptions.focusVisible = true
  }
  element.focus(focusOptions)
}

// ---------------------------------------------------------------------------------------------
// Tab at an edge
// ---------------------------------------------------------------------------------------------

/**
 * Where focus enters the containers, walking from `index` in the direction: the first (or, backward,
 * last) tabbable of the first container that has one. Containers after the first are skipped when
 * empty; the first one is its own target when empty, unless `fallback` is off. The first container
 * is the guarded one (a popup, the trap's region); the others are outside its subtree.
 */
export function getTrapEntryTarget(
  containers: Element[],
  index: number,
  backward: boolean,
  fallback = true,
): FocusableElement | null {
  const count = containers.length
  for (let step = 0; step < count; step += 1) {
    const position = (((index + (backward ? -step : step)) % count) + count) % count
    const container = containers[position]
    const list = getTrapTabbables(container, position > 0)
    const edge = backward ? list[list.length - 1] : list[0]
    if (edge) {
      return edge
    }
    if (position === 0) {
      return fallback ? (container as FocusableElement) : null
    }
  }
  return null
}

/**
 * The element a Tab (or Shift+Tab) on `active` moves to when `active` is at the edge of its
 * container, or `null` when the browser's own move stays inside. In the first container, an
 * element that is not in the list is at an edge only when the list is empty, or backward on the
 * container itself; in the others (no guards there), it always is.
 */
export function getTrapEdgeTarget(
  containers: Element[],
  active: Element | null,
  backward: boolean,
): FocusableElement | null {
  const index = containers.findIndex((container) => contains(container, active))
  if (index === -1) {
    return null
  }
  const container = containers[index]
  const list = getTrapTabbables(container, index > 0)
  const position = list.indexOf(active as FocusableElement)

  let atEdge: boolean
  if (list.length === 0) {
    atEdge = true
  } else if (position === -1) {
    atEdge = index > 0 || (backward && active === container)
  } else {
    atEdge = backward ? position === 0 : position === list.length - 1
  }
  if (!atEdge) {
    return null
  }

  return getTrapEntryTarget(containers, index + (backward ? -1 : 1), backward)
}

/** A Tab with focus inside the containers when none of them has a tabbable: stop it. */
export function isEmptyTrapTab(event: KeyboardEvent, containers: Element[], skipGuards = true) {
  if (event.key !== 'Tab' || containers.length === 0) {
    return false
  }
  const active = activeElement(ownerDocument(containers[0]))
  return (
    containers.some((container) => contains(container, active)) &&
    containers.every((container, index) => {
      return getTrapTabbables(container, index > 0, skipGuards).length === 0
    })
  )
}

// ---------------------------------------------------------------------------------------------
// Lost focus
// ---------------------------------------------------------------------------------------------

/**
 * Focuses the container after the focused element inside was removed, hidden or disabled. The
 * browser may move focus to the removed element right after this call and lose it in the same
 * tick, so it is retried in the next frame while focus is still lost.
 */
export function restoreLostFocus(container: HTMLElement, frame: Frame, options?: FocusOptions) {
  container.focus(options)
  frame.request(() => {
    const doc = ownerDocument(container)
    const currentActiveElement = activeElement(doc)
    if (currentActiveElement == null || currentActiveElement === doc.body) {
      container.focus(options)
    }
  })
}
