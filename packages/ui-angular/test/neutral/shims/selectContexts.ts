/**
 * The hooks of the Select context modules that upstream's tests call from their own function
 * components (`useSelectRootContext`). They read the context the root provides from the injector
 * of the component that renders.
 */
import { SELECT_ROOT } from '../../../src/select/context'
import { currentHostInjector } from '../adapter'

export function useSelectRootContext() {
  const context = currentHostInjector().get(SELECT_ROOT, null)
  if (context === null) {
    throw new Error(
      'Base UI: SelectRootContext is missing. Select parts must be placed within <Select.Root>.',
    )
  }
  return context.store
}
