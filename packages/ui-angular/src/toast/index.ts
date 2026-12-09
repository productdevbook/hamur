import {
  ToastAction,
  ToastArrow,
  ToastClose,
  ToastContent,
  ToastDescription,
  ToastPositioner,
  ToastProvider,
  ToastRoot,
  ToastTitle,
  ToastViewport,
} from './parts'
import { ToastPortal } from './ToastPortal'

export {
  ToastAction,
  ToastArrow,
  ToastClose,
  ToastContent,
  ToastDescription,
  ToastPositioner,
  ToastProvider,
  ToastRoot,
  ToastTitle,
  ToastViewport,
} from './parts'
export { ToastPortal } from './ToastPortal'
export { createToastManager, injectToastManager } from './manager'
export { toastRootStateAttributesMapping } from './stateMapping'
export { ToastStore } from './toastStore'
export type {
  ToastArrowState,
  ToastContentState,
  ToastPositionerState,
  ToastRootState,
  ToastViewportState,
} from './parts'
export type { ToastProviderDefaultInputs } from './toastParts'
export type {
  ToastManager,
  ToastManagerAddOptions,
  ToastManagerHandle,
  ToastManagerPositionerProps,
  ToastManagerPromiseOptions,
  ToastManagerUpdateOptions,
  StoredToast,
  ToastObject,
  ToastTypeState,
} from './types'

/** Every Toast part, for a component's `imports`. */
export const Toast = [
  ToastProvider,
  ToastViewport,
  ToastRoot,
  ToastContent,
  ToastTitle,
  ToastDescription,
  ToastClose,
  ToastAction,
  ToastPortal,
  ToastPositioner,
  ToastArrow,
] as const
export { provideDefaultInputs } from '../internals/defaultInputs'
