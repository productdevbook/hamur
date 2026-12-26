import { Toast as ToastPrimitive } from '@hamur/ui-vue/toast'

export { default as Toast } from './Toast.vue'
export { default as ToastAction } from './ToastAction.vue'
export { default as ToastClose } from './ToastClose.vue'
export { default as ToastContent } from './ToastContent.vue'
export { default as ToastDescription } from './ToastDescription.vue'
export { default as ToastPortal } from './ToastPortal.vue'
export { default as ToastProvider } from './ToastProvider.vue'
export { default as ToastTitle } from './ToastTitle.vue'
export { default as ToastViewport } from './ToastViewport.vue'
export { default as Toaster } from './Toaster.vue'

/**
 * The manager `Toaster` uses unless given another: `toast.add({ title })` from anywhere shows a
 * toast, as base-vega's does. It is Base UI's `createToastManager`, not state of this item's own.
 */
export const toast = ToastPrimitive.createToastManager()

export const createToastManager = ToastPrimitive.createToastManager
export const useToastManager = ToastPrimitive.useToastManager
export { default as ToastPositioner } from './ToastPositioner.vue'
export { default as ToastArrow } from './ToastArrow.vue'
