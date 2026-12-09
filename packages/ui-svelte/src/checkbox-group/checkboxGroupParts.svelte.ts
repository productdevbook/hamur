import { untrack } from 'svelte'
import type { AnyInstance } from '@hamur/ui-core/primitive/index'
import { CheckboxGroupFieldLink } from '@hamur/ui-dom/checkbox-group'
import { useFieldContext, useFormContext, useLabelableContext } from '../internals/internals.svelte'
import { useView } from '../internals/primitive-form.svelte'

/** The group is its Field's control: the link registers it once the DOM follows its value. */
export function useCheckboxGroup(
  instance: AnyInstance,
  uid: string,
  options: () => Record<string, any>,
  restProps: () => Record<string | symbol, any>,
) {
  const field = useFieldContext()
  const form = useFormContext()
  const labelable = useLabelableContext()
  const link = new CheckboxGroupFieldLink(instance)
  const value = useView(instance, (view) => view.state.value)
  const input = $derived({
    id: restProps().id ?? `base-ui-${uid}`,
    field,
    form,
    labelable,
    scope: labelable.registerControlId,
  })
  if (instance.host.env === 'server') link.write(untrack(() => input))
  else {
    $effect.pre(() => link.write(input))
    $effect(() => {
      void [value.value, options().disabled]
      link.sync(input)
    })
  }
  return restProps
}
