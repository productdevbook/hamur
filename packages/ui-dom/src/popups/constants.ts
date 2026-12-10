export const FOCUSABLE_ATTRIBUTE = 'data-base-ui-focusable'
export const ACTIVE_KEY = 'active'
export const SELECTED_KEY = 'selected'
export const TYPEABLE_SELECTOR =
  "input:not([type='hidden']):not([disabled])," +
  "[contenteditable]:not([contenteditable='false']),textarea:not([disabled])"
export const ARROW_LEFT = 'ArrowLeft'
export const ARROW_RIGHT = 'ArrowRight'
export const ARROW_UP = 'ArrowUp'
export const ARROW_DOWN = 'ArrowDown'
export const TYPEAHEAD_RESET_MS = 500
export const PATIENT_CLICK_THRESHOLD = 500
export const FOCUSABLE_POPUP_PROPS = { tabIndex: -1, [FOCUSABLE_ATTRIBUTE]: '' }

/**
 * Used for dropdowns that usually strictly prefer top/bottom placements and
 * use `var(--available-height)` to limit their height.
 */
export const DROPDOWN_COLLISION_AVOIDANCE = { fallbackAxisSide: 'none' } as const

/**
 * Used by regular popups that usually aren't scrollable and are allowed to
 * freely flip to any axis of placement.
 */
export const POPUP_COLLISION_AVOIDANCE = { fallbackAxisSide: 'end' } as const
export const DISABLED_TRANSITIONS_STYLE = { style: { transition: 'none' } }
