import { untrack } from 'svelte'
import type { AnyInstance } from '@hamur/ui-core/primitive/index'
import { RadioGroupFieldLink } from '@hamur/ui-dom/radio-group'
import type { RovingFocusRootApi } from '@hamur/ui-dom/roving-focus'
import { useDirection } from '../internals/direction.svelte'
import {
  useFieldContext,
  useFieldsetContext,
  useFormContext,
  useIdScope,
  useLabelableContext,
} from '../internals/internals.svelte'
import { useView } from '../internals/primitive-form.svelte'

/** The group is its Field's control: the link registers it once the DOM follows its value. */
export function useRadioGroup(
  instance: AnyInstance,
  uid: string,
  options: () => Record<string, any>,
  restProps: () => Record<string | symbol, any>,
) {
  useIdScope(uid)
  const field = useFieldContext()
  const form = useFormContext()
  const labelable = useLabelableContext()
  const fieldset = useFieldsetContext()
  const direction = useDirection()
  const link = new RadioGroupFieldLink(instance)
  const value = useView(instance, (view) => view.state.value)
  const input = $derived({
    id: restProps().id ?? `base-ui-${uid}`,
    field,
    form,
    labelable,
    scope: undefined,
    legendId: fieldset?.legendId,
  })
  const { setRtl } = instance.api as unknown as RovingFocusRootApi
  if (instance.host.env === 'server') link.write(untrack(() => input))
  else {
    $effect.pre(() => {
      link.write(input)
      setRtl(direction.value === 'rtl')
    })
    $effect(() => {
      void [value.value, options().disabled]
      link.sync(input)
    })
  }
  return restProps
}
