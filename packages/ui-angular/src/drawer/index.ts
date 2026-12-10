import {
  DrawerBackdrop,
  DrawerClose,
  DrawerContent,
  DrawerDescription,
  DrawerPopup,
  DrawerPortal,
  DrawerRoot,
  DrawerSwipeArea,
  DrawerTitle,
  DrawerTrigger,
  DrawerViewport,
} from './parts'
import { DrawerIndent, DrawerIndentBackground, DrawerProvider } from './provider'
import { DrawerVirtualKeyboardProvider } from './DrawerVirtualKeyboardProvider'

export {
  DrawerBackdrop,
  DrawerClose,
  DrawerContent,
  DrawerDescription,
  DrawerPopup,
  DrawerPortal,
  DrawerRoot,
  DrawerSwipeArea,
  DrawerTitle,
  DrawerTrigger,
  DrawerViewport,
} from './parts'
export { DrawerIndent, DrawerIndentBackground, DrawerProvider } from './provider'
export { DrawerVirtualKeyboardProvider } from './DrawerVirtualKeyboardProvider'
export { DrawerHandle, createDrawerHandle } from '@hamur/ui-dom/drawer'
export type {
  DrawerBackdropState,
  DrawerPopupState,
  DrawerSwipeAreaState,
  DrawerTriggerState,
  DrawerViewportState,
} from './parts'
export type { DrawerIndentState } from './provider'
export type {
  DrawerChangeEventDetails,
  DrawerOpenChangeEvent,
  DrawerRootActions,
  DrawerSnapPoint,
  DrawerSnapPointChangeEvent,
  DrawerStore,
  DrawerSwipeDirection,
} from './types'

/** Every Drawer part, for a component's `imports`. */
export const Drawer = [
  DrawerProvider,
  DrawerRoot,
  DrawerTrigger,
  DrawerPortal,
  DrawerBackdrop,
  DrawerViewport,
  DrawerPopup,
  DrawerContent,
  DrawerTitle,
  DrawerDescription,
  DrawerClose,
  DrawerSwipeArea,
  DrawerIndent,
  DrawerIndentBackground,
  DrawerVirtualKeyboardProvider,
] as const
