import { toastManagerOf } from '@hamur/ui-dom/toast'
import { useSelect } from '../internals/primitive'
import { useToastProviderContext } from './context'
import type { ToastObject, UseToastManagerReturnValue } from './types'

const toastsOf = (state: { toasts: ToastObject<any>[] }) => state.toasts

/**
 * Returns the array of toasts and methods to manage them. Read `toasts` where it is used (JSX, a
 * memo or an effect): it follows the list, and a destructured copy does not.
 */
export function useToastManager<Data extends object = any>(): UseToastManagerReturnValue<Data> {
  const instance = useToastProviderContext()
  const toasts = useSelect(instance, toastsOf)
  return {
    ...(toastManagerOf(instance) as unknown as Omit<UseToastManagerReturnValue<Data>, 'toasts'>),
    get toasts() {
      return toasts()
    },
  }
}
