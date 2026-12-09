/** The delay before a popover opens on hover, in milliseconds. */
export const POPOVER_OPEN_DELAY = 300

/**
 * The `outsidePressEvent` option of the popover's dismiss interaction. Ensures `aria-hidden` on
 * outside elements is removed immediately on outside press when trapping focus.
 */
export function getPopoverOutsidePressEvent(modal: boolean | 'trap-focus') {
  return {
    mouse: modal === 'trap-focus' ? 'sloppy' : 'intentional',
    touch: 'sloppy',
  } as const
}

/**
 * Whether the popover's focus manager is modal: a non-modal popover stays non-modal, and a modal
 * one only traps focus when it renders a `Popover.Close`, which lets touch screen readers escape.
 */
export function isPopoverFocusManagerModal(modal: boolean | 'trap-focus', hasClosePart: boolean) {
  return modal !== false && hasClosePart
}
