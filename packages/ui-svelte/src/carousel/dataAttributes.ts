export const CarouselRootDataAttributes = {
  orientation: 'data-orientation',
  scrolling: 'data-scrolling',
  dragging: 'data-dragging',
  playing: 'data-playing',
  paused: 'data-paused',
  atStart: 'data-at-start',
  atEnd: 'data-at-end',
} as const
export const CarouselViewportDataAttributes = {
  orientation: 'data-orientation',
  scrolling: 'data-scrolling',
  dragging: 'data-dragging',
} as const
export const CarouselSlideDataAttributes = {
  index: 'data-index',
  active: 'data-active',
  inView: 'data-in-view',
  orientation: 'data-orientation',
} as const
export const CarouselPreviousDataAttributes = { disabled: 'data-disabled' } as const
export const CarouselNextDataAttributes = { disabled: 'data-disabled' } as const
export const CarouselAutoplayControlDataAttributes = { playing: 'data-playing' } as const
export const CarouselTabListDataAttributes = { orientation: 'data-orientation' } as const
export const CarouselTabDataAttributes = {
  index: 'data-index',
  active: 'data-active',
  disabled: 'data-disabled',
} as const
