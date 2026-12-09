import { untrack, useContext } from 'solid-js'
import { dialogPrimitive } from '@hamur/ui-dom/dialog'
import type { DialogRuntime } from '@hamur/ui-dom/dialog'
import { useDialogRootContext as useRoot } from '../../../src/dialog/context'
import { instanceContext } from '../../../src/internals/primitive'

/**
 * Upstream's tests read the dialog's store with the React hook `store.useState(key, ...args)`.
 * A Dialog, AlertDialog or Drawer root answers with its instance's state, which the memo that
 * renders a test-file component tracks, and with the runtime's store for the rest. The store is
 * read when a test asks for it: reading `instance.api` wakes the root, which must not happen
 * while the test component renders.
 */
export function useDialogRootContext(optional?: boolean) {
  const root = optional ? useRoot(true) : useRoot()
  if (!root) {
    return undefined
  }
  const instance = useContext(instanceContext(dialogPrimitive))!
  const store = () => untrack(() => (instance.api as DialogRuntime).store)
  return new Proxy({} as ReturnType<typeof store>, {
    get(_, property) {
      if (property === 'useState') {
        return (key: string) => root.use(key)()
      }
      const target = store()
      const value = Reflect.get(target, property, target)
      return typeof value === 'function' ? value.bind(target) : value
    },
  })
}
