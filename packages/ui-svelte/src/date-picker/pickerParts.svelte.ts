import { getContext, setContext, untrack } from 'svelte'
import type { AnyInstance } from '@hamur/ui-core/primitive/index'
import { PickerFieldLink, pickerModel, pickerPopoverOf } from '@hamur/ui-dom/picker-primitive'
import type { PickerApi } from '@hamur/ui-dom/picker-primitive'
import type { GroupFieldInput } from '@hamur/ui-dom/primitive/groupField'
import {
  useFieldContext,
  useFieldsetContext,
  useFormContext,
  useIdScope,
  useLabelableContext,
} from '../internals/internals.svelte'
import { provideInstance, useInstance, useSelect } from '../internals/primitive.svelte'
import { useView } from '../internals/primitive-form.svelte'
import { usePopoverRootContext } from '../popover/context'

type Props = Record<string | symbol, any>

/** The names the six Roots provide their instance under: DatePicker's and DateRangePicker's parts look it up. */
const FAMILIES = ['date-picker', 'date-range-picker', 'time-picker']
const MISSING =
  'Base UI: DatePickerRootContext is missing. DatePicker parts must be placed within <DatePicker.Root> or <DateRangePicker.Root>.'

export const pickerApi = (instance: AnyInstance) => instance.api as unknown as PickerApi
export const selectPickerModel = (state: unknown, options: unknown) => pickerModel(state, options)

/** The instance of the picker the part is placed in, or the error a part outside a Root throws. */
export function usePickerInstance() {
  const instance = useInstance(FAMILIES[0]!)
  if (!instance) throw new Error(MISSING)
  return instance
}

/** What the Root outside the Popover shares with the picker inside it: its instance, for the popup's open change. */
export interface PickerShared {
  instance: AnyInstance | undefined
}
const sharedKey = Symbol('PickerShared')
const idKey = Symbol('PickerId')

export function providePickerShared(): PickerShared {
  const shared: PickerShared = { instance: undefined }
  setContext(sharedKey, shared)
  return shared
}

/**
 * The options the Root fills from the Popover around it (the primitive's `internal` ones): its
 * open state and store, and the hidden input's ref.
 */
export function usePickerRootOptions(uid: string, _authored: () => Props, rest: () => Props) {
  useIdScope(uid)
  setContext(idKey, uid)
  const store = usePopoverRootContext()
  const open = store.use('open')
  const popover = pickerPopoverOf(store)
  return () => ({ open: Boolean(open.value), popover, inputRef: rest().inputRef })
}

/**
 * The Root's Field side: the Field's state for every kind, a range's registration. It provides
 * the instance to the parts the six pickers share and to the Root outside the Popover.
 */
export function usePickerRoot(instance: AnyInstance, options: () => Props) {
  for (const family of FAMILIES) provideInstance(instance, family)
  const shared = getContext<PickerShared | undefined>(sharedKey)
  if (shared) shared.instance = instance
  const uid = getContext<string>(idKey)
  const field = useFieldContext()
  const form = useFormContext()
  const labelable = useLabelableContext()
  const fieldset = useFieldsetContext()
  const link = new PickerFieldLink(instance)
  const value = useView(instance, (view) => view.state.value)
  const model = useSelect(instance, selectPickerModel)
  const input = $derived({
    id: `base-ui-${uid}`,
    field,
    form,
    labelable,
    scope: undefined,
    legendId: fieldset?.legendId,
  } as unknown as GroupFieldInput)
  if (instance.host.env === 'server') link.write(untrack(() => input))
  else {
    $effect.pre(() => link.write(input))
    $effect(() => {
      void [value.value, model.value, options(), labelable.labelId, input]
      untrack(() => (link.write(input), link.sync(input)))
    })
  }
}
