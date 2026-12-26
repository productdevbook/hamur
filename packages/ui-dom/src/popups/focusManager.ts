import { addEventListener } from '@hamur/ui-utils/addEventListener'
import { mergeCleanups } from '@hamur/ui-utils/mergeCleanups'
import { ownerDocument } from '@hamur/ui-utils/owner'
import { platform } from '@hamur/ui-utils/platform'
import { activeElement, closest, contains, getTarget } from '@hamur/ui-utils/shadowDom'
import { isHTMLElement } from '@floating-ui/utils/dom'
import { createChangeEventDetails, REASONS } from '@hamur/ui-core'
import { createAttribute } from './createAttribute'
import { getFloatingFocusElement, isTypeableCombobox, isTypeableElement } from './element'
import { enqueueFocus } from './enqueueFocus'
import {
  addPreviouslyFocusedElement,
  clearHistory,
  focusReturnTarget,
  getFirstTabbableElement,
  getInitialFocusTarget,
  getInteractionType,
  previousFocus,
  returnFocusIn,
  isEmptyTrapTab,
  resolveFocusOption,
  resolveRef,
  restoreLostFocus,
} from './focusScope'
import type { FocusOption, InteractionType } from './focusScope'
import { isVirtualClick, isVirtualPointerEvent, stopEvent } from './event'
import { isElementVisible } from './listIndex'
import { markOthers } from './markOthers'
import { getNodeAncestors, getNodeChildren } from './nodes'
import {
  focusable,
  getNextTabbable,
  getPreviousTabbable,
  isOutsideEvent,
  isTabbable,
  tabbable,
} from './tabbable'
import type { FocusableElement } from './tabbable'
import { Frame, Timeout } from './timeout'
import type { RefLike } from './types'

export const CLICK_TRIGGER_IDENTIFIER = 'data-base-ui-click-trigger'

type ElementTarget = Element | RefLike<Element | null> | null | undefined

interface OpenChangeDetails {
  open: boolean
  reason: string
  nativeEvent: Event
  nested: boolean
  triggerElement?: Element | undefined
}

export {
  addPreviouslyFocusedElement,
  clearDisconnectedPreviouslyFocusedElements,
  focusReturnTarget,
  getFirstTabbableElement,
  getInitialFocusTarget,
  getInteractionType,
  getPreviouslyFocusedElement,
  getReturnFocusTarget,
  getTrapEdgeTarget,
  getTrapEntryTarget,
  getTrapTabbables,
  isEmptyTrapTab,
  resolveFocusOption,
  restoreLostFocus,
} from './focusScope'
export type { FocusOption, FocusTarget, InteractionType } from './focusScope'

function handleTabIndex(floatingFocusElement: HTMLElement) {
  if (
    floatingFocusElement.hasAttribute('tabindex') &&
    !floatingFocusElement.hasAttribute('data-tabindex')
  ) {
    return
  }

  if (!floatingFocusElement.getAttribute('role')?.includes('dialog')) {
    return
  }

  const focusableElements = focusable(floatingFocusElement)
  const tabbableContent = focusableElements.filter((element) => {
    const dataTabIndex = element.getAttribute('data-tabindex') || ''
    return (
      isTabbable(element) ||
      (element.hasAttribute('data-tabindex') && !dataTabIndex.startsWith('-'))
    )
  })
  const tabIndex = floatingFocusElement.getAttribute('tabindex')

  if (tabbableContent.length === 0) {
    if (tabIndex !== '0') {
      floatingFocusElement.setAttribute('tabindex', '0')
      // Mark our own write so the externally-managed early-return above doesn't
      // mistake it for a user-authored `tabindex` and freeze management.
      floatingFocusElement.setAttribute('data-tabindex', '0')
    }
  } else if (
    tabIndex !== '-1' ||
    (floatingFocusElement.hasAttribute('data-tabindex') &&
      floatingFocusElement.getAttribute('data-tabindex') !== '-1')
  ) {
    floatingFocusElement.setAttribute('tabindex', '-1')
    floatingFocusElement.setAttribute('data-tabindex', '-1')
  }
}

export interface FocusManagerPortal {
  portalNode: HTMLElement | null
  beforeInsideRef: RefLike<HTMLElement | null>
  afterInsideRef: RefLike<HTMLElement | null>
  beforeOutsideRef: RefLike<HTMLElement | null>
  afterOutsideRef: RefLike<HTMLElement | null>
}

/** Latest values of what `FocusManager` reads. Refs keep their timing in each framework. */
export interface FocusManagerParams {
  store: any
  tree: { nodesRef: { current: any[] } } | null | undefined
  portalContext: FocusManagerPortal | null | undefined
  disabled: boolean
  open: boolean
  domReference: Element | null
  floating: HTMLElement | null
  ignoreInitialFocus: boolean
  modal: boolean
  closeOnFocusOut: boolean
  restoreFocus: boolean | 'popup'
  nextFocusableElement: ElementTarget
  previousFocusableElement: ElementTarget
  getInsideElements: (() => Array<Element | null | undefined>) | undefined
  initialFocusRef: RefLike<FocusOption>
  returnFocusRef: RefLike<FocusOption>
  explicitReturnFocusRef: RefLike<boolean | undefined>
  openInteractionTypeRef: RefLike<InteractionType | null>
  openRef: RefLike<boolean>
  /**
   * The element focused when the popup opened, for a renderer whose focus effects run after the
   * popup's content moved focus inside (a binding in the commit that mounts it).
   */
  getFocusedBeforeOpen?: (() => Element | null) | undefined
  /** Focus a close handler moved outside the popup stays there (the menu's runtime closes first). */
  keepMovedFocus?: boolean | undefined
  /**
   * Whether focus is in a portaled popup nested in this one that the DOM does not show inside it.
   * The user's focus there is not replaced by the initial focus.
   */
  focusInNested?: (() => boolean) | undefined
}

/** Provides focus management for a popup. Each `connect` method is one effect. */
export class FocusManager {
  private preventReturnFocusRef = { current: false }
  private isPointerDownRef = { current: false }
  private pointerDownOutsideRef = { current: false }
  private lastFocusedTabbableRef = { current: null as FocusableElement | null }
  private closeTypeRef = { current: '' as InteractionType }
  private lastInteractionTypeRef = { current: '' as InteractionType }
  // A return-focus queued by the effect cleanup. If the effect re-arms in the same commit, a
  // dependency changed while the popup stayed open, so the cleanup was not a close.
  private pendingReturnFocusRef = { current: null as { cancelled: boolean } | null }

  readonly beforeGuardRef = { current: null as HTMLElement | null }
  readonly afterGuardRef = { current: null as HTMLElement | null }

  private blurTimeout = new Timeout()
  private pointerDownTimeout = new Timeout()
  private restoreFocusFrame = new Frame()

  constructor(private getParams: () => FocusManagerParams) {}

  dispose() {
    this.blurTimeout.clear()
    this.pointerDownTimeout.clear()
    this.restoreFocusFrame.cancel()
  }

  private resolveParams() {
    const params = this.getParams()
    return {
      ...params,
      floatingFocusElement: getFloatingFocusElement(params.floating),
      isUntrappedTypeableCombobox: isUntrappedCombobox(
        params.domReference,
        params.ignoreInitialFocus,
      ),
    }
  }

  private getNodeId() {
    return this.getParams().store.context.positioning?.nodeId
  }

  private getTabbableContent(
    container: Element | null = getFloatingFocusElement(this.getParams().floating),
  ) {
    return container ? tabbable(container) : []
  }

  private getResolvedInsideElements() {
    return (
      this.getParams()
        .getInsideElements?.()
        .filter((element): element is Element => element != null) ?? []
    )
  }

  connectTabTrap() {
    const { disabled, modal, floatingFocusElement, isUntrappedTypeableCombobox } =
      this.resolveParams()
    if (disabled || !modal) {
      return undefined
    }

    const onKeyDown = (event: KeyboardEvent) => {
      // The focus guards have nothing to focus, so we need to stop the event.
      if (
        floatingFocusElement &&
        isEmptyTrapTab(event, [floatingFocusElement], false) &&
        !isUntrappedTypeableCombobox
      ) {
        stopEvent(event)
      }
    }

    const doc = ownerDocument(floatingFocusElement)
    return addEventListener(doc, 'keydown', onKeyDown)
  }

  connectInteractionTracking() {
    const { portalContext, disabled, open, domReference, floating, floatingFocusElement } =
      this.resolveParams()
    if (disabled || !open) {
      return undefined
    }

    const doc = ownerDocument(floatingFocusElement)

    const clearPointerDownOutside = () => {
      this.pointerDownOutsideRef.current = false
    }

    const onPointerDown = (event: PointerEvent) => {
      const target = getTarget(event) as Element | null
      const insideElements = this.getResolvedInsideElements()
      const pointerTargetInside =
        contains(floating, target) ||
        contains(domReference, target) ||
        contains(portalContext?.portalNode, target) ||
        insideElements.some((element) => element === target || contains(element, target))
      this.pointerDownOutsideRef.current = !pointerTargetInside
      this.lastInteractionTypeRef.current = (event.pointerType as InteractionType) || 'keyboard'

      if (closest(target, `[${CLICK_TRIGGER_IDENTIFIER}]`)) {
        this.isPointerDownRef.current = true
        // Reset on the next tick so a single click on a click-trigger doesn't
        // permanently suppress focus-out closing for the lifetime of the instance.
        this.pointerDownTimeout.start(0, () => {
          this.isPointerDownRef.current = false
        })
      }
    }

    const onKeyDown = () => {
      this.lastInteractionTypeRef.current = 'keyboard'
    }

    return mergeCleanups(
      addEventListener(doc, 'pointerdown', onPointerDown, true),
      addEventListener(doc, 'pointerup', clearPointerDownOutside, true),
      addEventListener(doc, 'pointercancel', clearPointerDownOutside, true),
      addEventListener(doc, 'keydown', onKeyDown, true),
      // Avoid a stale `true` leaking into the next open (e.g. keep-mounted popups)
      // if the popup dismissed between pointerdown and pointerup.
      clearPointerDownOutside,
    )
  }

  connectFocusOut() {
    const {
      store,
      tree,
      portalContext,
      disabled,
      domReference,
      floating,
      modal,
      closeOnFocusOut,
      restoreFocus,
      nextFocusableElement,
      previousFocusableElement,
      floatingFocusElement,
      isUntrappedTypeableCombobox,
    } = this.resolveParams()
    const storeContext = store.context
    if (disabled || !closeOnFocusOut) {
      return undefined
    }

    const doc = ownerDocument(floatingFocusElement)

    // In Safari, buttons lose focus when pressing them.
    const handlePointerDown = () => {
      this.isPointerDownRef.current = true
      this.pointerDownTimeout.start(0, () => {
        this.isPointerDownRef.current = false
      })
    }

    const handleFocusIn = (event: FocusEvent) => {
      const target = getTarget(event) as FocusableElement | null
      if (isTabbable(target)) {
        this.lastFocusedTabbableRef.current = target
      }
    }

    const handleFocusOutside = (event: FocusEvent) => {
      const relatedTarget = event.relatedTarget as HTMLElement | null
      const currentTarget = event.currentTarget
      const target = getTarget(event) as HTMLElement | null

      // When focus is lost to the body (e.g. on a backdrop press), record the element that
      // had focus so a confirmation dialog opened while the body is focused can return focus
      // to it. Scoped to `modal` to avoid non-modal popups polluting the shared stack.
      if (modal && relatedTarget == null && target != null && contains(floating, target)) {
        addPreviouslyFocusedElement(target)
      }

      queueMicrotask(() => {
        const nodeId = this.getNodeId()
        const triggers = store.context.triggerElements
        const insideElements = this.getResolvedInsideElements()
        const isRelatedFocusGuard =
          relatedTarget?.hasAttribute(createAttribute('focus-guard')) &&
          [
            this.beforeGuardRef.current,
            this.afterGuardRef.current,
            portalContext?.beforeInsideRef.current,
            portalContext?.afterInsideRef.current,
            portalContext?.beforeOutsideRef.current,
            portalContext?.afterOutsideRef.current,
            resolveRef(previousFocusableElement),
            resolveRef(nextFocusableElement),
          ].includes(relatedTarget)

        const movedToUnrelatedNode = !(
          contains(domReference, relatedTarget) ||
          contains(floating, relatedTarget) ||
          contains(relatedTarget, floating) ||
          contains(portalContext?.portalNode, relatedTarget) ||
          insideElements.some(
            (element) => element === relatedTarget || contains(element, relatedTarget),
          ) ||
          triggers.hasMatchingElement((trigger: Element) => contains(trigger, relatedTarget)) ||
          isRelatedFocusGuard ||
          (tree &&
            (getNodeChildren(tree.nodesRef.current, nodeId).find(
              (node) =>
                contains(node.context?.elements.floating, relatedTarget) ||
                contains(node.context?.elements.domReference, relatedTarget),
            ) ||
              getNodeAncestors(tree.nodesRef.current, nodeId).find(
                (node) =>
                  [
                    node.context?.elements.floating,
                    getFloatingFocusElement(node.context?.elements.floating),
                  ].includes(relatedTarget) ||
                  node.context?.elements.domReference === relatedTarget,
              )))
        )

        if (currentTarget === domReference && floatingFocusElement) {
          handleTabIndex(floatingFocusElement)
        }

        // Restore focus to the previously focused tabbable element to prevent
        // focus from being lost outside the floating tree.
        if (
          restoreFocus &&
          currentTarget !== domReference &&
          !isElementVisible(target) &&
          activeElement(doc) === doc.body
        ) {
          // Let `FloatingPortal` effect knows that focus is still inside the
          // floating tree.
          if (isHTMLElement(floatingFocusElement)) {
            // If explicitly requested to restore focus to the popup container, do not search
            // for the next/previous tabbable element.
            if (restoreFocus === 'popup') {
              restoreLostFocus(floatingFocusElement, this.restoreFocusFrame)
              return
            }
            floatingFocusElement.focus()
          }

          const tabbableContent = this.getTabbableContent() as Array<Element | null>
          const prevTabbable = this.lastFocusedTabbableRef.current
          const nodeToFocus =
            (prevTabbable && tabbableContent.includes(prevTabbable) ? prevTabbable : null) ||
            tabbableContent[tabbableContent.length - 1] ||
            floatingFocusElement

          if (isHTMLElement(nodeToFocus)) {
            nodeToFocus.focus()
          }
        }

        // https://github.com/floating-ui/floating-ui/issues/3060
        if (storeContext.insideReactTree) {
          storeContext.insideReactTree = false
          return
        }

        // Focus did not move inside the floating tree, and there are no tabbable
        // portal guards to handle closing.
        if (
          (isUntrappedTypeableCombobox ? true : !modal) &&
          relatedTarget &&
          movedToUnrelatedNode &&
          !this.isPointerDownRef.current &&
          // Fix React 18 Strict Mode returnFocus due to double rendering.
          // For an "untrapped" typeable combobox (input role=combobox with
          // initialFocus=false), re-opening the popup and tabbing out should still close it even
          // when the previously focused element (e.g. the next tabbable outside the popup) is
          // focused again. Otherwise, the popup remains open on the second Tab sequence:
          // click input -> Tab (closes) -> click input -> Tab.
          // Allow closing when `isUntrappedTypeableCombobox` regardless of the previously focused element.
          (isUntrappedTypeableCombobox || relatedTarget !== previousFocus(doc))
        ) {
          this.preventReturnFocusRef.current = true
          store.setOpen(false, createChangeEventDetails(REASONS.focusOut, event))
        }
      })
    }

    const markInsideReactTree = () => {
      if (this.pointerDownOutsideRef.current) {
        return
      }
      storeContext.insideReactTree = true
      this.blurTimeout.start(0, () => {
        storeContext.insideReactTree = false
      })
    }

    const anchorElement = isHTMLElement(domReference) ? domReference : null
    if (!floating && !anchorElement) {
      return undefined
    }

    return mergeCleanups(
      anchorElement && addEventListener(anchorElement, 'focusout', handleFocusOutside),
      anchorElement && addEventListener(anchorElement, 'pointerdown', handlePointerDown),
      floating && addEventListener(floating, 'focusin', handleFocusIn),
      floating && addEventListener(floating, 'focusout', handleFocusOutside),
      floating &&
        portalContext &&
        addEventListener(floating, 'focusout', markInsideReactTree, true),
    )
  }

  connectAriaHidden() {
    const {
      tree,
      portalContext,
      disabled,
      open,
      domReference,
      floating,
      modal,
      nextFocusableElement,
      previousFocusableElement,
      isUntrappedTypeableCombobox,
    } = this.resolveParams()
    if (disabled || !floating || !open) {
      return undefined
    }

    // Don't hide portals nested within the parent portal.
    const portalNodes = Array.from(
      portalContext?.portalNode?.querySelectorAll(`[${createAttribute('portal')}]`) || [],
    )

    const ancestors = tree ? getNodeAncestors(tree.nodesRef.current, this.getNodeId()) : []
    const rootAncestorComboboxDomReference = ancestors.find((node) =>
      isTypeableCombobox(node.context?.elements.domReference || null),
    )?.context?.elements.domReference

    const controlInsideElements = [
      floating,
      ...portalNodes,
      this.beforeGuardRef.current,
      this.afterGuardRef.current,
      portalContext?.beforeOutsideRef.current,
      portalContext?.afterOutsideRef.current,
      ...this.getResolvedInsideElements(),
    ]
    const insideElements = [
      ...controlInsideElements,
      rootAncestorComboboxDomReference,
      resolveRef(previousFocusableElement),
      resolveRef(nextFocusableElement),
      isUntrappedTypeableCombobox ? domReference : null,
    ].filter((x): x is Element => x != null)

    const ariaHiddenCleanup = markOthers(insideElements, {
      ariaHidden: modal || isUntrappedTypeableCombobox,
      mark: false,
    })

    const markerInsideElements = [floating, ...portalNodes].filter((x): x is Element => x != null)
    const markerCleanup = markOthers(markerInsideElements)

    return () => {
      markerCleanup()
      ariaHiddenCleanup()
    }
  }

  focusInitialElement() {
    const {
      store,
      disabled,
      open,
      initialFocusRef,
      openInteractionTypeRef,
      openRef,
      floatingFocusElement,
      focusInNested,
    } = this.resolveParams()
    const storeContext = store.context
    if (!open || disabled || !isHTMLElement(floatingFocusElement)) {
      return
    }

    this.closeTypeRef.current = ''
    this.lastInteractionTypeRef.current = ''

    const doc = ownerDocument(floatingFocusElement)
    const previouslyFocusedElement = activeElement(doc)

    // Wait for any layout effect state setters to execute to set `tabIndex`.
    queueMicrotask(() => {
      // `null` should fallback to default behavior in case of an empty ref.
      const resolvedInitialFocus = resolveFocusOption(
        initialFocusRef.current,
        openInteractionTypeRef.current || '',
      )
      if (resolvedInitialFocus === false) {
        return
      }

      const focusAlreadyInsideFloatingEl = contains(floatingFocusElement, previouslyFocusedElement)

      if (focusAlreadyInsideFloatingEl) {
        return
      }

      const elToFocus: FocusableElement =
        resolvedInitialFocus === true
          ? getInitialFocusTarget(floatingFocusElement)
          : resolvedInitialFocus

      const hadFocusInside = contains(floatingFocusElement, activeElement(doc))

      // Focus that entered the popup and left again before the frame is the user's; it is not
      // pulled back to the initial element.
      let focusEntered = false
      const onFocusIn = () => {
        focusEntered = true
      }
      floatingFocusElement.addEventListener('focusin', onFocusIn, { once: true })

      // Screen readers re-sync focus to their cursor right after a synthesized press. A focus
      // that lands a frame later reads as a stray move and gets pulled back to the reference.
      const openEvent = storeContext.openEvent
      const openedByVirtualPress =
        openEvent?.type === 'mousedown' && isVirtualClick(openEvent as MouseEvent)

      // enqueueFocus returns a rAF-cancel function; we intentionally don't cancel this focus.
      void enqueueFocus(elToFocus, {
        sync: openedByVirtualPress,
        preventScroll: elToFocus === floatingFocusElement,
        shouldFocus() {
          floatingFocusElement.removeEventListener('focusin', onFocusIn)
          // If the floating element has closed before this runs — e.g. tabbing out of a
          // kept-mounted popup — don't pull focus back onto the initial element after it has
          // legitimately moved elsewhere.
          if (!openRef.current) {
            return false
          }

          if (hadFocusInside) {
            return true
          }

          if (focusEntered) {
            return false
          }

          if (focusInNested?.()) {
            return false
          }

          const currentActiveElement = activeElement(doc)
          const focusMovedInside =
            currentActiveElement !== elToFocus &&
            contains(floatingFocusElement, currentActiveElement)

          return !focusMovedInside
        },
      })
    })
  }

  connectReturnFocus() {
    const {
      store,
      tree,
      disabled,
      domReference,
      floating,
      returnFocusRef,
      explicitReturnFocusRef,
      openInteractionTypeRef,
      floatingFocusElement,
    } = this.resolveParams()
    const { events } = store.context
    if (disabled || !floatingFocusElement) {
      this.pendingReturnFocusRef.current = null
      return undefined
    }

    if (this.pendingReturnFocusRef.current) {
      this.pendingReturnFocusRef.current.cancelled = true
      this.pendingReturnFocusRef.current = null
    }

    const doc = ownerDocument(floatingFocusElement)
    const elementFocusedBeforeOpen = this.getParams().getFocusedBeforeOpen?.() ?? activeElement(doc)
    // Only an explicit `null` interaction type represents a programmatic open.
    // `undefined` is normalized to `''` by the prop default, so it never reaches
    // here as nullish and is intentionally not treated as programmatic.
    const preferPreviousFocus = openInteractionTypeRef.current == null

    // Safari and Firefox on macOS don't focus a pressed button, so record the reference instead.
    addPreviouslyFocusedElement(
      elementFocusedBeforeOpen === doc.body && !preferPreviousFocus
        ? domReference
        : elementFocusedBeforeOpen,
    )

    const onOpenChangeLocal = (details: OpenChangeDetails) => {
      if (!details.open) {
        this.closeTypeRef.current = getInteractionType(
          details.nativeEvent,
          this.lastInteractionTypeRef.current,
        )
      }

      // Focus guards transfer focus themselves; other close handlers may still need return focus.
      if (
        (details.reason === REASONS.focusOut &&
          details.triggerElement?.hasAttribute(createAttribute('focus-guard'))) ||
        (details.reason === REASONS.triggerHover && details.nativeEvent.type === 'mouseleave')
      ) {
        this.preventReturnFocusRef.current = true
      }

      if (details.reason !== REASONS.outsidePress) {
        return
      }

      if (details.nested) {
        this.preventReturnFocusRef.current = false
      } else if (
        isVirtualClick(details.nativeEvent as MouseEvent) ||
        isVirtualPointerEvent(details.nativeEvent as PointerEvent)
      ) {
        this.preventReturnFocusRef.current = false
      } else {
        // On outside press, only return focus to the reference when the browser supports the
        // `focus({ preventScroll })` option; without it, restoring focus scrolls the page.
        // Chrome on Android and Samsung Internet still don't support `preventScroll`
        // (https://issues.chromium.org/issues/41453122), so the runtime check keeps return
        // focus disabled there to avoid the scroll jump.
        let isPreventScrollSupported = false
        ownerDocument(floatingFocusElement)
          .createElement('div')
          .focus({
            get preventScroll() {
              isPreventScrollSupported = true
              return false
            },
          })

        if (isPreventScrollSupported) {
          this.preventReturnFocusRef.current = false
        } else {
          this.preventReturnFocusRef.current = true
        }
      }
    }

    events.on('openchange', onOpenChangeLocal)

    const getReturnElement = (closeType: InteractionType) => {
      // `null` should fallback to default behavior in case of an empty ref.
      const resolvedReturnFocusValue = resolveFocusOption(returnFocusRef.current, closeType)
      if (resolvedReturnFocusValue === false) {
        return null
      }

      if (resolvedReturnFocusValue === true) {
        // Focus that was already inside the popup when this ran, such as on a trigger registered
        // while open, is not a place to return to once the popup closes.
        const previous = contains(floating, elementFocusedBeforeOpen)
          ? null
          : elementFocusedBeforeOpen
        return returnFocusIn(doc, domReference, previous, preferPreviousFocus)
      }

      return resolvedReturnFocusValue
    }

    return () => {
      events.off('openchange', onOpenChangeLocal)

      const activeEl = activeElement(doc)
      const insideElements = this.getResolvedInsideElements()
      const isFocusInsideFloatingTree =
        contains(floating, activeEl) ||
        insideElements.some((element) => element === activeEl || contains(element, activeEl)) ||
        (tree &&
          getNodeChildren(tree.nodesRef.current, this.getNodeId(), false).some((node) =>
            contains(node.context?.elements.floating, activeEl),
          ))

      const returnFocusValueOrFn = returnFocusRef.current
      const closeType = this.closeTypeRef.current
      let returnElement = getReturnElement(closeType)
      const returnsInside = contains(floating, returnElement)

      const job = { cancelled: false }
      this.pendingReturnFocusRef.current = job

      queueMicrotask(() => {
        if (this.pendingReturnFocusRef.current === job) {
          this.pendingReturnFocusRef.current = null
        }
        // Upstream resolves the target once the popup has unmounted, so an element focused inside
        // it (a trigger registered while open) yields to the reference.
        if (returnsInside && !returnElement?.isConnected) {
          returnElement = getReturnElement(closeType)
        }
        // `returnElement` if it is tabbable, otherwise its first tabbable child,
        // otherwise `returnElement` itself (which may not be tabbable at all).
        if (returnFocusValueOrFn === true) {
          returnElement = returnFocusIn(doc, returnElement, null, false)
        }
        let tabbableReturnElement = getFirstTabbableElement(returnElement)
        // A hidden element, such as an item in a closed Select or `keepMounted` Menu, can't take
        // focus. Use the newest visible element focused before it instead, unless the closing
        // commit already moved focus (e.g. `autoFocus`).
        if (tabbableReturnElement?.isConnected && closest(tabbableReturnElement, '[hidden]')) {
          tabbableReturnElement = [activeEl, doc.body].includes(activeElement(doc))
            ? previousFocus(doc, true) || null
            : null
        }
        // Read in the cleanup on purpose: the latest `explicitReturnFocus` decides.
        const hasExplicitReturnFocus =
          explicitReturnFocusRef.current ?? typeof returnFocusValueOrFn !== 'boolean'
        // Upstream's cleanup runs after the closing handler: focus it moved elsewhere stays.
        const focusedNow = activeElement(doc)
        const movedAway =
          Boolean(this.getParams().keepMovedFocus) &&
          !hasExplicitReturnFocus &&
          focusedNow !== activeEl &&
          focusedNow !== doc.body &&
          focusedNow !== tabbableReturnElement &&
          !contains(floating, focusedNow)

        if (
          !job.cancelled &&
          !movedAway &&
          returnFocusValueOrFn &&
          !this.preventReturnFocusRef.current &&
          isHTMLElement(tabbableReturnElement) &&
          tabbableReturnElement.ownerDocument === doc &&
          // If the focus moved somewhere else after mount, avoid returning focus
          // since it likely entered a different element which should be
          // respected: https://github.com/floating-ui/floating-ui/issues/2607
          (!hasExplicitReturnFocus && tabbableReturnElement !== activeEl && activeEl !== doc.body
            ? isFocusInsideFloatingTree
            : true)
        ) {
          focusReturnTarget(tabbableReturnElement, closeType)
        }

        // A cancelled return must also clear suppression before the next close.
        this.preventReturnFocusRef.current = false
      })
    }
  }

  blurBeforeUnmount() {
    const { open, floating } = this.resolveParams()
    if (!platform.engine.webkit || open || !floating) {
      return
    }

    const activeEl = activeElement(ownerDocument(floating))
    if (!isHTMLElement(activeEl) || !isTypeableElement(activeEl)) {
      return
    }

    if (contains(floating, activeEl)) {
      activeEl.blur()
    }
  }

  connectTabIndex() {
    const { disabled, floatingFocusElement } = this.resolveParams()
    if (disabled || !floatingFocusElement) {
      return undefined
    }
    handleTabIndex(floatingFocusElement)
    return () => {
      queueMicrotask(() => clearHistory(ownerDocument(floatingFocusElement)))
    }
  }

  handleBeforeGuardFocus = (event: FocusEvent) => {
    const { modal, portalContext, domReference, previousFocusableElement } = this.getParams()
    if (modal) {
      const els = this.getTabbableContent()
      els[els.length - 1]?.focus()
    } else if (portalContext?.portalNode) {
      this.preventReturnFocusRef.current = false
      if (isOutsideEvent(event, portalContext.portalNode)) {
        const nextTabbable = getNextTabbable(domReference)
        nextTabbable?.focus()
      } else {
        ;(
          resolveRef(previousFocusableElement ?? portalContext.beforeOutsideRef) as HTMLElement
        )?.focus()
      }
    }
  }

  handleAfterGuardFocus = (event: FocusEvent) => {
    const { modal, closeOnFocusOut, portalContext, domReference, nextFocusableElement } =
      this.getParams()
    if (modal) {
      this.getTabbableContent()[0]?.focus()
    } else if (portalContext?.portalNode) {
      if (closeOnFocusOut) {
        this.preventReturnFocusRef.current = true
      }

      if (isOutsideEvent(event, portalContext.portalNode)) {
        const prevTabbable = getPreviousTabbable(domReference)
        prevTabbable?.focus()
      } else {
        ;(resolveRef(nextFocusableElement ?? portalContext.afterOutsideRef) as HTMLElement)?.focus()
      }
    }
  }
}

/**
 * A typeable combobox reference (e.g. input/textarea) with `initialFocus={false}` has different
 * focus semantics: focus is not trapped inside the floating element, so in the modal case the
 * guards are not rendered, but `aria-hidden` is still applied to the outside nodes.
 */
export function isUntrappedCombobox(domReference: Element | null, ignoreInitialFocus: boolean) {
  return isTypeableCombobox(domReference) && ignoreInitialFocus
}
