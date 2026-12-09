import { checkboxPrimitive } from '@hamur/ui-dom/checkbox'
import { provideInstance, usePrimitive } from '../internals/primitive.svelte'
import type { CheckboxRootState } from './types'

export type { CheckboxRootState }

/** Upstream's Indicator test renders the part in a context holding a state: an instance. */
export function setCheckboxRootContext(context: { readonly state: CheckboxRootState }) {
  const options = () => {
    const { checked, disabled, readOnly, required, indeterminate } = context.state
    return { checked, disabled, readOnly, required, indeterminate }
  }
  provideInstance(usePrimitive(checkboxPrimitive, options, 'checkbox-context'))
}
