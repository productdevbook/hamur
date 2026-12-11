import { createChangeEventDetails, REASONS, toNativeEvent } from '@hamur/ui-core'
import { platform } from '@hamur/ui-utils/platform'
import { getTarget } from '@hamur/ui-utils/shadowDom'
import { safePolygon } from './safePolygon'

/**
 * Registers a submenu trigger and hands it the popup when the submenu is already open.
 * Runs after the generic trigger registration.
 */
export function syncSubmenuTriggerRegistration(input: {
  store: any
  element: Element | null
  triggerId: string | undefined
  closeDelay: number
}) {
  const { store, element, triggerId, closeDelay } = input
  const activeTriggerElement = store.select('activeTriggerElement')
  if (
    element !== null &&
    store.select('open') &&
    (activeTriggerElement === element || store.select('activeTriggerId') == null)
  ) {
    store.update({
      activeTriggerId: triggerId ?? null,
      activeTriggerElement: element,
      closeDelay,
    })
  }
}

/**
 * Tracks whether focus returned to the trigger through the submenu's focus guard, so the submenu
 * closes. Observes focus leaving the guard inside its positioner. When the portal is in a shadow
 * root, the trigger's focus event can report the shadow host as `relatedTarget`, not the guard.
 */
export class SubmenuGuardFocus {
  focusReturnedThroughGuard = false

  constructor(
    private store: any,
    private getTriggerElement: () => Element | null,
  ) {}

  /** Run when the submenu opens or its positioner changes. */
  connect(open: boolean, positionerElement: HTMLElement | null) {
    if (!open || !positionerElement) {
      return undefined
    }

    const handleGuardFocusOut = (event: FocusEvent) => {
      if (getTarget(event) === this.store.context.beforeContentFocusGuardRef.current) {
        this.focusReturnedThroughGuard = event.relatedTarget === this.getTriggerElement()
      }
    }

    positionerElement.addEventListener('focusout', handleGuardFocusOut, true)
    return () => {
      this.focusReturnedThroughGuard = false
      positionerElement.removeEventListener('focusout', handleGuardFocusOut, true)
    }
  }

  /** The trigger's `focus` handler: close when focus returned through the guard. */
  onTriggerFocus = (event: FocusEvent) => {
    // Close when focus returns through the submenu's guard to its trigger. This also lets screen
    // reader users move past the trigger in the parent menu. Direct focus from a submenu item,
    // such as on hover, leaves the submenu open.
    if (this.store.select('open') && this.focusReturnedThroughGuard) {
      this.focusReturnedThroughGuard = false
      this.store.setOpen(false, createChangeEventDetails(REASONS.focusOut, toNativeEvent(event)))
    }
  }
}

const VOICE_OVER_EXPANDED_PROPS = { 'aria-expanded': undefined }

/** The item metadata of a submenu trigger, which highlights it in the parent menu on hover. */
export function createSubmenuTriggerMetadata(parentMenuStore: any, getIndex: () => number) {
  return {
    type: 'submenu-trigger' as const,
    setActive(event: MouseEvent) {
      if (parentMenuStore.select('highlightItemOnHover')) {
        parentMenuStore.setActiveIndex(getIndex(), REASONS.pointer, event)
      }
    },
  }
}

export interface SubmenuTriggerPropsInput {
  store: any
  parentMenuStore: any
  open: boolean
  highlighted: boolean
  parentVirtualFocus: boolean
  popupId: string | undefined
  openMethod: string | null
  lastOpenChangeReason: string | null
  guardFocus: SubmenuGuardFocus
}

/** The props of a submenu trigger beyond the item's and the interactions'. */
export function getSubmenuTriggerProps(input: SubmenuTriggerPropsInput) {
  const {
    parentMenuStore,
    open,
    highlighted,
    parentVirtualFocus,
    popupId,
    openMethod,
    lastOpenChangeReason,
    guardFocus,
  } = input

  // Arrow keys open the submenu through list navigation without dispatching a click, so
  // `openMethod` stays null there; Enter and Space do dispatch one and report `keyboard`.
  const openedByKeyboard =
    lastOpenChangeReason === REASONS.listNavigation || openMethod === 'keyboard'
  // Opening a submenu changes the trigger's expanded state while the trigger still holds focus, and
  // VoiceOver announces that state change instead of the submenu item that focus moves to a moment
  // later, so the first item is never announced. Dropping the state while the submenu is open
  // avoids the announcement without claiming the submenu is collapsed; `aria-haspopup` still
  // conveys that the item opens a submenu.
  const shouldOmitExpanded = open && openedByKeyboard && platform.screenReader.voiceOver

  return {
    omitExpandedProps: shouldOmitExpanded ? VOICE_OVER_EXPANDED_PROPS : undefined,
    props: {
      'aria-controls': popupId,
      // A virtually focused parent keeps real focus on its input, so the trigger must stay out
      // of the tab order.
      tabIndex: parentVirtualFocus || !(open || highlighted) ? -1 : 0,
      onFocus: guardFocus.onTriggerFocus,
      onBlur() {
        if (highlighted) {
          parentMenuStore.setActiveIndex(null, REASONS.none)
        }
      },
    },
  }
}

export function getSubmenuTriggerInteractionOptions(input: {
  parentMenuStore: any
  hoverEnabled: boolean
  openOnHover: boolean
  disabled: boolean
  delay: number
  closeDelay: number
}) {
  const { parentMenuStore, hoverEnabled, openOnHover, disabled, delay, closeDelay } = input
  return {
    hover: {
      enabled: hoverEnabled && openOnHover && !disabled,
      handleClose: safePolygon({ blockPointerEvents: true }),
      mouseOnly: true,
      move: true,
      restMs: delay,
      delay: { open: delay, close: closeDelay },
      shouldOpen: delay > 0 ? () => parentMenuStore.select('allowMouseEnter') : undefined,
      // Chrome can drop the trigger's `mouseleave` during a fast pointer sweep, leaving a stale
      // submenu open (see mui/base-ui#5152): cancel from `mouseout` too.
      guardStaleOpen: true,
    },
    click: {
      enabled: !disabled,
      event: 'mousedown' as const,
      // Without toggling, TalkBack users cannot close the submenu to reach the next parent menu
      // item: moving the virtual cursor outside does not close it, and moving forward again
      // re-enters the still-open submenu. Keep toggling enabled so activating its trigger closes
      // it. Toggling applies to touch and keyboard activation. In hover mode, mouse presses are
      // ignored and the first activation after hover-opening keeps the submenu open.
      toggle: true,
      ignoreMouse: openOnHover,
      stickIfOpen: openOnHover,
    },
  }
}
