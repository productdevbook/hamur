export const TourTriggerDataAttributes = {
  popupOpen: 'data-popup-open',
  disabled: 'data-disabled',
} as const
export const TourBackdropDataAttributes = {
  open: 'data-open',
  closed: 'data-closed',
  startingStyle: 'data-starting-style',
  endingStyle: 'data-ending-style',
  centered: 'data-centered',
} as const
export const TourBackdropCssVariables = {
  spotlightX: '--spotlight-x',
  spotlightY: '--spotlight-y',
  spotlightWidth: '--spotlight-width',
  spotlightHeight: '--spotlight-height',
  spotlightRadius: '--spotlight-radius',
} as const
export const TourSpotlightDataAttributes = {
  open: 'data-open',
  closed: 'data-closed',
  startingStyle: 'data-starting-style',
  endingStyle: 'data-ending-style',
  instant: 'data-instant',
} as const
export const TourSpotlightCssVariables = TourBackdropCssVariables
export const TourPositionerDataAttributes = {
  open: 'data-open',
  closed: 'data-closed',
  anchorHidden: 'data-anchor-hidden',
  side: 'data-side',
  align: 'data-align',
  centered: 'data-centered',
  instant: 'data-instant',
} as const
export const TourPositionerCssVariables = {
  availableWidth: '--available-width',
  availableHeight: '--available-height',
  anchorWidth: '--anchor-width',
  anchorHeight: '--anchor-height',
  transformOrigin: '--transform-origin',
  positionerWidth: '--positioner-width',
  positionerHeight: '--positioner-height',
} as const
export const TourPopupDataAttributes = {
  open: 'data-open',
  closed: 'data-closed',
  startingStyle: 'data-starting-style',
  endingStyle: 'data-ending-style',
  side: 'data-side',
  align: 'data-align',
  instant: 'data-instant',
  first: 'data-first',
  last: 'data-last',
  centered: 'data-centered',
  direction: 'data-direction',
  resolving: 'data-resolving',
} as const
export const TourPopupCssVariables = {
  popupWidth: '--popup-width',
  popupHeight: '--popup-height',
} as const
export const TourArrowDataAttributes = {
  open: 'data-open',
  closed: 'data-closed',
  side: 'data-side',
  align: 'data-align',
  uncentered: 'data-uncentered',
} as const
export const TourProgressDataAttributes = { first: 'data-first', last: 'data-last' } as const
export const TourPreviousDataAttributes = { disabled: 'data-disabled' } as const
export const TourNextDataAttributes = { last: 'data-last' } as const
