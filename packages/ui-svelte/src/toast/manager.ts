import { toastManagerOf } from '@hamur/ui-dom/toast'
import { useSelect } from '../internals/primitive.svelte'
import { useToastProviderContext } from './context'
import type { UseToastManagerReturnValue } from './types'

/**
 * Returns the array of toasts and methods to manage them. Read `toasts` where it is used: it
 * follows the list, and a destructured copy does not.
 */
export function useToastManager<Data extends object = any>(): UseToastManagerReturnValue<Data> {
  const instance = useToastProviderContext()
  const toasts = useSelect(instance, (state) => state.toasts)

  return {
    get toasts() {
      return toasts.value
    },
    ...toastManagerOf(instance),
  } as UseToastManagerReturnValue<Data>
}
