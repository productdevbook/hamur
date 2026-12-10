import { tick } from 'svelte'
import type { FormApi } from '@hamur/ui-core/form'
import type { AnyInstance } from '@hamur/ui-core/primitive/index'
import { provideFormContext } from '../internals/internals.svelte'
import { normalizeProps } from '../internals/primitive.svelte'

/** The Form context for its Fields, `actionsRef`, and the submit handling over the author's `onsubmit`. */
export function useFormRoot(
  instance: AnyInstance,
  _uid: string,
  _options: () => Record<string, any>,
  restProps: () => Record<string | symbol, any>,
) {
  const api = instance.api as FormApi
  provideFormContext(instance)
  // Svelte runs a parent's effects before its children's: the Fields publish their errors after.
  const commit = api.commit
  api.commit = () => void tick().then(tick).then(commit)
  $effect(() => {
    const ref = restProps().actionsRef
    if (ref) ref.current = { validate: api.validate }
  })
  return () => {
    const { actionsRef: _, onsubmit, ...rest } = normalizeProps(restProps())
    return {
      noValidate: true,
      ...rest,
      onsubmit: (event: Event) => api.submit(event, () => onsubmit?.(event)),
    }
  }
}
