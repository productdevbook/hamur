import { contains, getTarget } from '@hamur/ui-utils/shadowDom'
import { isElement } from '@floating-ui/utils/dom'

interface DialogOutsidePressStore {
  readonly context: {
    readonly internalBackdropRef: { current: Element | null }
    readonly backdropRef: { current: Element | null }
    readonly outsidePressEnabledRef: { current: boolean }
  }
}

export function getDialogOutsidePressEvent(
  store: DialogOutsidePressStore,
  modal: boolean | 'trap-focus',
) {
  if (store.context.internalBackdropRef.current || store.context.backdropRef.current) {
    return 'intentional' as const
  }
  // Ensure `aria-hidden` on outside elements is removed immediately
  // on outside press when trapping focus.
  return {
    mouse: modal === 'trap-focus' ? ('sloppy' as const) : ('intentional' as const),
    touch: 'sloppy' as const,
  }
}

export function shouldDialogCloseOnOutsidePress(
  store: DialogOutsidePressStore,
  event: MouseEvent | TouchEvent,
  options: {
    isTopmost: boolean
    disablePointerDismissal: boolean
    modal: boolean | 'trap-focus'
    popupElement: Element | null
  },
) {
  const { isTopmost, disablePointerDismissal, modal, popupElement } = options
  if (!store.context.outsidePressEnabledRef.current) {
    return false
  }

  // For mouse events, only accept left button (button 0)
  // For touch events, a single touch is equivalent to left button
  if ('button' in event && event.button !== 0) {
    return false
  }
  if ('touches' in event) {
    // Outside press can be handled on `touchend`, where the lifted point is
    // reported in `changedTouches` and `touches` contains any remaining
    // active points. Treat it as a single-finger tap only when exactly one
    // touch ended and no other fingers are still down.
    if (event.type === 'touchend') {
      if (event.changedTouches.length !== 1 || event.touches.length !== 0) {
        return false
      }
    } else if (event.touches.length !== 1) {
      return false
    }
  }

  const target = getTarget(event) as Element | null
  if (isTopmost && !disablePointerDismissal) {
    // Only close if the click occurred on the dialog's owning backdrop.
    // This supports multiple modal dialogs that aren't nested in the tree:
    // https://github.com/mui/base-ui/issues/1320
    if (modal) {
      const internalBackdrop = store.context.internalBackdropRef.current
      const backdrop = store.context.backdropRef.current
      return internalBackdrop || backdrop
        ? internalBackdrop === target ||
            contains(backdrop, target) ||
            // `target` can be the document, which contains the popup but isn't an element.
            (contains(target, popupElement) &&
              !(isElement(target) && target.hasAttribute('data-base-ui-portal')))
        : true
    }
    return true
  }
  return false
}
