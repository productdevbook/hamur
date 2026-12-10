import type { AnyInstance } from '@hamur/ui-core/primitive/index'
import { provideFieldsetContext, useFieldsetContext } from '../internals/internals.svelte'

/** The enclosing Fieldset's `disabled`, which the root gets from its context. */
export function useFieldsetOptions(_uid: string) {
  const parent = useFieldsetContext()
  return () => ({ parentDisabled: Boolean(parent?.disabled) })
}

export function useFieldsetRoot(
  instance: AnyInstance,
  _uid: string,
  _options: () => Record<string, any>,
  restProps: () => Record<string | symbol, any>,
) {
  provideFieldsetContext(instance)
  return restProps
}
