import { addEventListener } from '@hamur/ui-utils/addEventListener'
import { platform } from '@hamur/ui-utils/platform'
import { mergeCleanups } from '@hamur/ui-utils/mergeCleanups'
import { ownerDocument } from '@hamur/ui-utils/owner'
import { activeElement, contains, getTarget } from '@hamur/ui-utils/shadowDom'
import { getWindow, isElement, isHTMLElement } from '@floating-ui/utils/dom'
import { createChangeEventDetails, REASONS } from '@hamur/ui-core'
import { createAttribute } from './createAttribute'
import { isTargetInsideEnabledTrigger, isTypeableElement, matchesFocusVisible } from './element'
import { isReactEvent } from './event'
import { Timeout } from './timeout'

const isMacSafari = platform.os.mac && platform.engine.webkit

const native = (event: any) => (isReactEvent(event) ? event.nativeEvent : event)

export interface FocusInteractionParams {
  store: any
  delay: number | undefined
  /** The element that takes focus for the reference, when it is not the reference itself. */
  focusElement?: (() => Element | null) | undefined
}

/** Opens the floating element while the reference element has focus, like CSS `:focus`. */
export class FocusInteraction {
  private blockFocus = false
  // Track which reference should be blocked from re-opening after Escape/press dismissal.
  private blockedReference: Element | null = null
  private keyboardModality = true
  private timeout = new Timeout()

  constructor(private getParams: () => FocusInteractionParams) {}

  dispose() {
    this.timeout.clear()
  }

  private focusedReference() {
    const { store, focusElement } = this.getParams()
    const reference = store.select('anchorElement') as Element | null
    return reference && (focusElement?.() ?? reference)
  }

  connectWindow() {
    const { store } = this.getParams()
    const win = getWindow(store.select('anchorElement'))

    // If the reference was focused and the user left the tab/window, and the
    // floating element was not open, the focus should be blocked when they
    // return to the tab/window.
    const onBlur = () => {
      const focused = this.focusedReference()
      if (
        !store.select('open') &&
        isHTMLElement(focused) &&
        focused === activeElement(ownerDocument(focused))
      ) {
        this.blockFocus = true
        this.blockedReference = store.select('anchorElement')
      }
    }

    const onKeyDown = () => {
      this.keyboardModality = true
    }

    const onPointerDown = () => {
      this.keyboardModality = false
    }

    return mergeCleanups(
      addEventListener(win, 'blur', onBlur),
      isMacSafari && addEventListener(win, 'keydown', onKeyDown, true),
      isMacSafari && addEventListener(win, 'pointerdown', onPointerDown, true),
    )
  }

  connectOpenChange() {
    const { store } = this.getParams()
    const { events } = store.context

    const onOpenChangeLocal = (details: { reason: string }) => {
      if (details.reason === REASONS.triggerPress || details.reason === REASONS.escapeKey) {
        const referenceElement = store.select('anchorElement')
        if (isElement(referenceElement)) {
          this.blockedReference = referenceElement
          this.blockFocus = true
        }
      }
    }

    events.on('openchange', onOpenChangeLocal)
    return () => {
      events.off('openchange', onOpenChangeLocal)
    }
  }

  private resetBlockedFocus() {
    this.blockFocus = false
    this.blockedReference = null
  }

  readonly referenceProps = {
    onMouseLeave: () => {
      this.resetBlockedFocus()
    },
    onFocus: (event: any) => {
      const { store, delay } = this.getParams()
      const focusTarget = event.currentTarget as Element

      if (this.blockFocus) {
        if (this.blockedReference === focusTarget) {
          return
        }

        this.resetBlockedFocus()
      }

      const nativeEvent = native(event)
      const target = getTarget(nativeEvent)

      if (isElement(target)) {
        // Safari fails to match `:focus-visible` if focus was initially
        // outside the document.
        if (isMacSafari && !event.relatedTarget) {
          if (!this.keyboardModality && !isTypeableElement(target)) {
            return
          }
        } else if (!matchesFocusVisible(target)) {
          return
        }
      }

      const movedFromOtherEnabledTrigger = isTargetInsideEnabledTrigger(
        event.relatedTarget,
        store.context.triggerElements,
      )

      const { currentTarget } = event

      if ((store.select('open') && movedFromOtherEnabledTrigger) || !delay) {
        store.setOpen(
          true,
          createChangeEventDetails(REASONS.triggerFocus, nativeEvent, currentTarget as HTMLElement),
        )
        return
      }

      this.timeout.start(delay, () => {
        if (this.blockFocus) {
          return
        }

        store.setOpen(
          true,
          createChangeEventDetails(REASONS.triggerFocus, nativeEvent, currentTarget as HTMLElement),
        )
      })
    },
    onBlur: (event: any) => {
      const { store } = this.getParams()
      this.resetBlockedFocus()

      const relatedTarget = event.relatedTarget
      const nativeEvent = native(event)

      // Hit the non-modal focus management portal guard. Focus will be
      // moved into the floating element immediately after.
      const movedToFocusGuard =
        isElement(relatedTarget) &&
        relatedTarget.hasAttribute(createAttribute('focus-guard')) &&
        relatedTarget.getAttribute('data-type') === 'outside'

      // Wait for the window blur listener to fire.
      this.timeout.start(0, () => {
        const domReference = store.select('anchorElement')
        const activeEl = activeElement(ownerDocument(domReference))

        // Focus left the page, keep it open.
        if (!relatedTarget && activeEl === this.focusedReference()) {
          return
        }

        // When focusing the reference element (e.g. regular click), then
        // clicking into the floating element, prevent it from hiding.
        // Note: it must be focusable, e.g. `tabindex="-1"`.
        // We can not rely on relatedTarget to point to the correct element
        // as it will only point to the shadow host of the newly focused element
        // and not the element that actually has received focus if it is located
        // inside a shadow root.
        if (
          contains(store.context.positioning?.refs.floating.current, activeEl) ||
          contains(domReference, activeEl) ||
          movedToFocusGuard
        ) {
          return
        }

        // If the next focused element is one of the triggers, do not close
        // the floating element. The focus handler of that trigger will
        // handle the open state.
        const nextFocusedElement = relatedTarget ?? activeEl
        if (isTargetInsideEnabledTrigger(nextFocusedElement, store.context.triggerElements)) {
          return
        }

        store.setOpen(false, createChangeEventDetails(REASONS.triggerFocus, nativeEvent))
      })
    },
  }
}
