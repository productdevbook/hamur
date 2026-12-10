/**
 * The popup presets (01 · Popup layer): each the behavior fields and the feature modules it
 * imports, so a page that never imports `dialogPreset` ships no scroll lock. Each value is what the
 * component does today, read from its source (upstream `tests/ui-upstream/react/src`, which the five
 * packages follow):
 *
 * - dialog: `dialog/root/useDialogRoot.ts` (outside press `{ mouse: 'intentional', touch: 'sloppy' }`
 *   without a backdrop, scroll lock when `modal === true`), `dialog/popup/DialogPopup.tsx`
 *   (`FloatingFocusManager modal={modal !== false}`, default `initialFocus` and `finalFocus`).
 * - alertDialog: `dialog/root/useRenderDialogRoot.tsx` (always modal) and AlertDialog's
 *   `disablePointerDismissal`: no outside press.
 * - drawer: `drawer/root/DrawerRoot.tsx` (`modal = true`), `drawer/popup/DrawerPopup.tsx` (as Dialog).
 * - popover: `popover/root/PopoverRoot.tsx` (`modal = false`, outside press
 *   `{ mouse: 'intentional', touch: 'sloppy' }`), `popover/popup/PopoverPopup.tsx` (non-modal focus
 *   manager, `closeOnFocusOut` by default), `openOnHover` off (hover delay 300 when on,
 *   `dom/src/popups/popoverInteractions.ts`).
 * - tooltip: `tooltip/root/TooltipRoot.tsx` (`useDismiss` defaults: `'sloppy'`), no focus manager,
 *   `tooltip/trigger/TooltipTrigger.tsx` (`useFocus`: closes on blur; hover delay 600,
 *   `tooltip/utils/constants.ts`, close delay 0).
 * - previewCard: `preview-card/root/PreviewCardRoot.tsx` (`useDismiss` defaults), no focus manager,
 *   `preview-card/trigger/PreviewCardTrigger.tsx` (`useFocus`; delays 600 and 300 with the safe
 *   polygon, `preview-card/utils/constants.ts`).
 * - menu: `menu/root/MenuRoot.tsx` (`modal` default true, `dom/src/popups/menuStore.ts`;
 *   `useDismiss` `'sloppy'`), `menu/popup/MenuPopup.tsx` (focus manager modal only for a context
 *   menu), `menu/positioner/MenuPositioner.tsx` (scroll lock when modal).
 * - submenu: `menu/submenu-trigger/MenuSubmenuTrigger.tsx` (hover delay 100, close delay 0, safe
 *   polygon); nested menus ignore `modal`.
 * - contextMenu: `menu/popup/MenuPopup.tsx` (`modal={isContextMenu}`: focus trapped).
 * - menubar: `menubar/Menubar.tsx` (`modal = true`); its menus are menus.
 * - navigationMenu: `navigation-menu/list/NavigationMenuList.tsx` (`outsidePressEvent:
 *   'intentional'`), no focus manager, `navigation-menu/root/NavigationMenuRoot.tsx` (delays 50 and
 *   50).
 * - select: `select/root/SelectRoot.tsx` (`modal = true`, `useDismiss` defaults),
 *   `select/popup/SelectPopup.tsx` (non-modal focus manager).
 * - combobox: `combobox/root/AriaCombobox.tsx` (outside press `{ mouse: 'sloppy', touch:
 *   'intentional' }`), `combobox/popup/ComboboxPopup.tsx` (with the input outside the popup: no
 *   initial focus, `finalFocus` false).
 * - toast: `toast/` has no dismissal layer, focus manager or hover opening; Escape is the
 *   viewport's.
 *
 * Contradicting combinations, which throw in development (`checkPopupBehavior`):
 * 1. `tab: 'trap'` with `closeOnBlur: true`: focus never leaves a trap.
 * 2. `tab: 'close'` with `closeOnBlur: false`: Tab out could not close it.
 * 3. `tab: 'native'` with `focusOnOpen` or `focusReturn`: native means no focus management.
 * 4. `modal: 'trap-focus'` with a Tab mode other than `'trap'`.
 * 5. A field without the feature that does it: `modal: true` without `scrollLockFeature`, `hover`
 *    without `hoverFeature`, an outside press without `dismissFeature`, a Tab mode other than
 *    `'native'` or `closeOnBlur` without `focusFeature`.
 */
import type { PopupFeature } from './popup-features'
import {
  alertDialogRuntimePreset,
  comboboxRuntimePreset,
  contextMenuRuntimePreset,
  dialogRuntimePreset,
  drawerRuntimePreset,
  menuRuntimePreset,
  menubarRuntimePreset,
  navigationMenuRuntimePreset,
  popoverRuntimePreset,
  previewCardRuntimePreset,
  selectRuntimePreset,
  submenuRuntimePreset,
  tooltipRuntimePreset,
  popupAsleep,
} from './popupRuntimePresets'
import {
  dismissFeature,
  focusFeature,
  hoverFeature,
  positionFeature,
  scrollLockFeature,
} from './popup-features'

/**
 * What Tab does: `trap` cycles inside the popup, `close` leaves it and closes it, `flow` leaves it
 * open, `native` leaves the browser's order alone with no focus management.
 */
export type PopupTabMode = 'trap' | 'close' | 'flow' | 'native'

export type OutsidePressType = 'intentional' | 'sloppy'
/** When an outside press closes the popup: on the click, or on the press itself. */
export type OutsidePressTiming =
  | OutsidePressType
  | { readonly mouse: OutsidePressType; readonly touch: OutsidePressType }

export interface PopupHover {
  /** Milliseconds before a hover opens it. */
  readonly delay: number
  /** Milliseconds before leaving closes it. */
  readonly closeDelay: number
  /** Whether the pointer may cross to the popup through the safe polygon. */
  readonly safePolygon: boolean
}

/** The behavior fields of a preset; each may be overridden beside the preset. */
export interface PopupBehavior {
  /** `true` locks the scroll; `'trap-focus'` traps focus only. */
  readonly modal: boolean | 'trap-focus'
  readonly tab: PopupTabMode
  /** `false`: an outside press never closes it. */
  readonly outsidePress: OutsidePressTiming | false
  /** Whether opening moves focus into the popup. */
  readonly focusOnOpen: boolean
  /** Whether closing returns focus (`finalFocus`, the trigger, the element focused before). */
  readonly focusReturn: boolean
  /** Hover opening, or `false`. */
  readonly hover: PopupHover | false
  /** Whether focus leaving the trigger and the popup closes it. */
  readonly closeOnBlur: boolean
  /** Whether Escape closes it (the layer stack). */
  readonly escapeKey: boolean
}

/** The options `asleep` reads: the popup is asleep while closed and never opened (rule 12). */
export interface PopupAsleepOptions {
  readonly open?: boolean | undefined
  readonly defaultOpen?: boolean | undefined
}

export interface PopupPreset extends PopupBehavior {
  readonly name: string
  readonly features: readonly PopupFeature[]
  /** The primitive's `asleep`: closed and never opened. */
  readonly asleep: (options: PopupAsleepOptions) => boolean
}

export { popupAsleep }

const has = (features: readonly PopupFeature[], feature: PopupFeature) =>
  features.some((candidate) => candidate.name === feature.name)

/** Throws in development on a contradicting combination (the header's list). */
export function checkPopupBehavior(
  name: string,
  behavior: PopupBehavior,
  features: readonly PopupFeature[],
) {
  if (process.env.NODE_ENV === 'production') {
    return
  }
  const fail = (why: string) => {
    throw new Error(`Base UI: popup preset "${name}" ${why}. Change one of the two fields.`)
  }
  if (behavior.tab === 'trap' && behavior.closeOnBlur) {
    fail("sets `tab: 'trap'` with `closeOnBlur`, but focus never leaves a trap")
  }
  if (behavior.tab === 'close' && !behavior.closeOnBlur) {
    fail("sets `tab: 'close'` without `closeOnBlur`, so Tab out could not close it")
  }
  if (behavior.tab === 'native' && (behavior.focusOnOpen || behavior.focusReturn)) {
    fail("sets `tab: 'native'` with `focusOnOpen` or `focusReturn`, which manage focus")
  }
  if (behavior.modal === 'trap-focus' && behavior.tab !== 'trap') {
    fail("sets `modal: 'trap-focus'` with a Tab mode other than `'trap'`")
  }
  const needs: [boolean, PopupFeature][] = [
    [behavior.modal === true, scrollLockFeature],
    [behavior.hover !== false, hoverFeature],
    [behavior.outsidePress !== false, dismissFeature],
    [behavior.tab !== 'native' || behavior.closeOnBlur, focusFeature],
  ]
  for (const [needed, feature] of needs) {
    if (needed && !has(features, feature)) {
      fail(`needs the "${feature.name}" feature, which it does not import`)
    }
  }
}

/** Defines a preset, checked in development; an app defines its own from dom's features. */
export function definePopupPreset(
  preset: Omit<PopupPreset, 'asleep'> & Partial<Pick<PopupPreset, 'asleep'>>,
): PopupPreset {
  checkPopupBehavior(preset.name, preset, preset.features)
  return { asleep: popupAsleep, ...preset }
}

// A spread argument (`...dialogPreset`) reads as a possible getter to the bundler, which then keeps
// every preset, and the features they name, in a build that imports one: the spread is inside.
const withFeatures = (preset: PopupPreset, features: readonly PopupFeature[]) =>
  definePopupPreset({ ...preset, features })

export const dialogPreset = /* @__PURE__ */ withFeatures(dialogRuntimePreset, [
  dismissFeature,
  focusFeature,
  scrollLockFeature,
])

export const alertDialogPreset = /* @__PURE__ */ withFeatures(alertDialogRuntimePreset, [
  focusFeature,
  scrollLockFeature,
])

export const drawerPreset = /* @__PURE__ */ withFeatures(drawerRuntimePreset, [
  dismissFeature,
  focusFeature,
  scrollLockFeature,
])

export const popoverPreset = /* @__PURE__ */ withFeatures(popoverRuntimePreset, [
  dismissFeature,
  focusFeature,
  positionFeature,
  hoverFeature,
  scrollLockFeature,
])

export const tooltipPreset = /* @__PURE__ */ withFeatures(tooltipRuntimePreset, [
  dismissFeature,
  focusFeature,
  hoverFeature,
  positionFeature,
])

export const previewCardPreset = /* @__PURE__ */ withFeatures(previewCardRuntimePreset, [
  dismissFeature,
  focusFeature,
  hoverFeature,
  positionFeature,
])

export const menuPreset = /* @__PURE__ */ withFeatures(menuRuntimePreset, [
  dismissFeature,
  focusFeature,
  hoverFeature,
  positionFeature,
  scrollLockFeature,
])

export const submenuPreset = /* @__PURE__ */ withFeatures(submenuRuntimePreset, [
  dismissFeature,
  focusFeature,
  hoverFeature,
  positionFeature,
])

export const contextMenuPreset = /* @__PURE__ */ withFeatures(contextMenuRuntimePreset, [
  dismissFeature,
  focusFeature,
  positionFeature,
  scrollLockFeature,
])

export const menubarPreset = /* @__PURE__ */ withFeatures(menubarRuntimePreset, [
  dismissFeature,
  focusFeature,
  hoverFeature,
  positionFeature,
  scrollLockFeature,
])

export const navigationMenuPreset = /* @__PURE__ */ withFeatures(navigationMenuRuntimePreset, [
  dismissFeature,
  hoverFeature,
  positionFeature,
])

export const selectPreset = /* @__PURE__ */ withFeatures(selectRuntimePreset, [
  dismissFeature,
  focusFeature,
  positionFeature,
  scrollLockFeature,
])

export const comboboxPreset = /* @__PURE__ */ withFeatures(comboboxRuntimePreset, [
  dismissFeature,
  focusFeature,
  positionFeature,
  scrollLockFeature,
])

export const toastPreset = /* @__PURE__ */ definePopupPreset({
  name: 'toast',
  modal: false,
  tab: 'native',
  outsidePress: false,
  focusOnOpen: false,
  focusReturn: false,
  escapeKey: false,
  hover: false,
  closeOnBlur: false,
  features: [],
})
