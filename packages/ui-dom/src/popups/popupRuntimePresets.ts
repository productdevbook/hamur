import {
  dismissFeature,
  focusFeature,
  hoverFeature,
  positionFeature,
  scrollLockFeature,
} from './popup-features'
import type { PopupAsleepOptions, PopupPreset } from './popup-presets'

/** Closed and never opened: the kernel never puts an instance back to sleep. */
export const popupAsleep = (options: PopupAsleepOptions) =>
  !(options.open ?? options.defaultOpen ?? false)

// The fields of each preset, for the runtimes: they do the features' work themselves and pass
// `features: []` to `createPopup`, so the features stay in development only, for its check.
export const dialogRuntimePreset: PopupPreset = {
  name: 'dialog',
  modal: true,
  tab: 'trap',
  outsidePress: { mouse: 'intentional', touch: 'sloppy' },
  focusOnOpen: true,
  focusReturn: true,
  escapeKey: true,
  hover: false,
  closeOnBlur: false,
  asleep: popupAsleep,
  features:
    process.env.NODE_ENV !== 'production' ? [dismissFeature, focusFeature, scrollLockFeature] : [],
}

export const alertDialogRuntimePreset: PopupPreset = {
  name: 'alertDialog',
  modal: true,
  tab: 'trap',
  outsidePress: false,
  focusOnOpen: true,
  focusReturn: true,
  escapeKey: true,
  hover: false,
  closeOnBlur: false,
  asleep: popupAsleep,
  features: process.env.NODE_ENV !== 'production' ? [focusFeature, scrollLockFeature] : [],
}

export const drawerRuntimePreset: PopupPreset = {
  name: 'drawer',
  modal: true,
  tab: 'trap',
  outsidePress: { mouse: 'intentional', touch: 'sloppy' },
  focusOnOpen: true,
  focusReturn: true,
  escapeKey: true,
  hover: false,
  closeOnBlur: false,
  asleep: popupAsleep,
  features:
    process.env.NODE_ENV !== 'production' ? [dismissFeature, focusFeature, scrollLockFeature] : [],
}

export const popoverRuntimePreset: PopupPreset = {
  name: 'popover',
  modal: false,
  tab: 'close',
  outsidePress: { mouse: 'intentional', touch: 'sloppy' },
  focusOnOpen: true,
  focusReturn: true,
  escapeKey: true,
  hover: false,
  closeOnBlur: true,
  asleep: popupAsleep,
  features:
    process.env.NODE_ENV !== 'production'
      ? [dismissFeature, focusFeature, positionFeature, hoverFeature, scrollLockFeature]
      : [],
}

export const tooltipRuntimePreset: PopupPreset = {
  name: 'tooltip',
  modal: false,
  tab: 'native',
  outsidePress: 'sloppy',
  focusOnOpen: false,
  focusReturn: false,
  escapeKey: true,
  hover: { delay: 600, closeDelay: 0, safePolygon: false },
  closeOnBlur: true,
  asleep: popupAsleep,
  features:
    process.env.NODE_ENV !== 'production'
      ? [dismissFeature, focusFeature, hoverFeature, positionFeature]
      : [],
}

export const previewCardRuntimePreset: PopupPreset = {
  name: 'previewCard',
  modal: false,
  tab: 'native',
  outsidePress: 'sloppy',
  focusOnOpen: false,
  focusReturn: false,
  escapeKey: true,
  hover: { delay: 600, closeDelay: 300, safePolygon: true },
  closeOnBlur: true,
  asleep: popupAsleep,
  features:
    process.env.NODE_ENV !== 'production'
      ? [dismissFeature, focusFeature, hoverFeature, positionFeature]
      : [],
}

export const menuRuntimePreset: PopupPreset = {
  name: 'menu',
  modal: true,
  tab: 'close',
  outsidePress: 'sloppy',
  focusOnOpen: true,
  focusReturn: true,
  escapeKey: true,
  hover: false,
  closeOnBlur: true,
  asleep: popupAsleep,
  features:
    process.env.NODE_ENV !== 'production'
      ? [dismissFeature, focusFeature, hoverFeature, positionFeature, scrollLockFeature]
      : [],
}

export const submenuRuntimePreset: PopupPreset = {
  name: 'submenu',
  modal: false,
  tab: 'close',
  outsidePress: 'sloppy',
  focusOnOpen: true,
  focusReturn: true,
  escapeKey: true,
  hover: { delay: 100, closeDelay: 0, safePolygon: true },
  closeOnBlur: true,
  asleep: popupAsleep,
  features:
    process.env.NODE_ENV !== 'production'
      ? [dismissFeature, focusFeature, hoverFeature, positionFeature]
      : [],
}

export const contextMenuRuntimePreset: PopupPreset = {
  name: 'contextMenu',
  modal: true,
  tab: 'trap',
  outsidePress: 'sloppy',
  focusOnOpen: true,
  focusReturn: true,
  escapeKey: true,
  hover: false,
  closeOnBlur: false,
  asleep: popupAsleep,
  features:
    process.env.NODE_ENV !== 'production'
      ? [dismissFeature, focusFeature, positionFeature, scrollLockFeature]
      : [],
}

export const menubarRuntimePreset: PopupPreset = {
  name: 'menubar',
  modal: true,
  tab: 'close',
  outsidePress: 'sloppy',
  focusOnOpen: true,
  focusReturn: true,
  escapeKey: true,
  hover: false,
  closeOnBlur: true,
  asleep: popupAsleep,
  features:
    process.env.NODE_ENV !== 'production'
      ? [dismissFeature, focusFeature, hoverFeature, positionFeature, scrollLockFeature]
      : [],
}

export const navigationMenuRuntimePreset: PopupPreset = {
  name: 'navigationMenu',
  modal: false,
  tab: 'native',
  outsidePress: 'intentional',
  focusOnOpen: false,
  focusReturn: false,
  escapeKey: true,
  hover: { delay: 50, closeDelay: 50, safePolygon: true },
  closeOnBlur: false,
  asleep: popupAsleep,
  features:
    process.env.NODE_ENV !== 'production' ? [dismissFeature, hoverFeature, positionFeature] : [],
}

export const selectRuntimePreset: PopupPreset = {
  name: 'select',
  modal: true,
  tab: 'close',
  outsidePress: 'sloppy',
  focusOnOpen: true,
  focusReturn: true,
  escapeKey: true,
  hover: false,
  closeOnBlur: true,
  asleep: popupAsleep,
  features:
    process.env.NODE_ENV !== 'production'
      ? [dismissFeature, focusFeature, positionFeature, scrollLockFeature]
      : [],
}

export const comboboxRuntimePreset: PopupPreset = {
  name: 'combobox',
  modal: false,
  tab: 'close',
  outsidePress: { mouse: 'sloppy', touch: 'intentional' },
  focusOnOpen: false,
  focusReturn: false,
  escapeKey: true,
  hover: false,
  closeOnBlur: true,
  asleep: popupAsleep,
  features:
    process.env.NODE_ENV !== 'production'
      ? [dismissFeature, focusFeature, positionFeature, scrollLockFeature]
      : [],
}
