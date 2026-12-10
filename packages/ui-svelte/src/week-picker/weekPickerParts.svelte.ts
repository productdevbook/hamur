import { getContext, setContext, untrack } from 'svelte'
import type { AnyInstance } from '@hamur/ui-core/primitive/index'
import { WeekPickerFieldLink, weekPickerModel } from '@hamur/ui-dom/week-picker'
import type { WeekPickerApi } from '@hamur/ui-dom/week-picker'
import { pickerPopoverOf } from '@hamur/ui-dom/picker-primitive'
import type { GroupFieldInput } from '@hamur/ui-dom/primitive/groupField'
import {
  useFieldContext,
  useFormContext,
  useIdScope,
  useLabelableContext,
} from '../internals/internals.svelte'
import { provideInstance, useInstance } from '../internals/primitive.svelte'
import { useView } from '../internals/primitive-form.svelte'
import { usePopoverRootContext } from '../popover/context'

type Props = Record<string | symbol, any>

const FAMILY = 'week-picker'
const MISSING =
  'Base UI: WeekPickerRootContext is missing. WeekPicker parts must be placed within <WeekPicker.Root>.'

export const weekPickerApi = (instance: AnyInstance) => instance.api as unknown as WeekPickerApi
export const selectWeekPickerModel = (state: unknown, options: unknown) =>
  weekPickerModel(state, options)

/** The instance of the picker the part is placed in, or the error a part outside a Root throws. */
export function useWeekPickerInstance() {
  const instance = useInstance(FAMILY)
  if (!instance) throw new Error(MISSING)
  return instance
}

/** What the Root outside the Popover shares with the picker inside it: its instance, for the popup's open change. */
export interface WeekPickerShared {
  instance: AnyInstance | undefined
}
const sharedKey = Symbol('WeekPickerShared')
const idKey = Symbol('WeekPickerId')

export function provideWeekPickerShared(): WeekPickerShared {
  const shared: WeekPickerShared = { instance: undefined }
  setContext(sharedKey, shared)
  return shared
}

/** The options the Root fills from the Popover around it (the primitive's `internal` ones). */
export function useWeekPickerRootOptions(uid: string, _rest: () => Props) {
  useIdScope(uid)
  setContext(idKey, uid)
  const store = usePopoverRootContext()
  const open = store.use('open')
  const popover = pickerPopoverOf(store)
  return () => ({ open: Boolean(open.value), popover })
}

/** The Root's Field side: the Trigger is the Field's control. It provides the instance to the parts. */
export function useWeekPickerRoot(instance: AnyInstance, options: () => Props) {
  provideInstance(instance, FAMILY)
  const shared = getContext<WeekPickerShared | undefined>(sharedKey)
  if (shared) shared.instance = instance
  const uid = getContext<string>(idKey)
  const field = useFieldContext()
  const form = useFormContext()
  const labelable = useLabelableContext()
  const link = new WeekPickerFieldLink(instance)
  const value = useView(instance, (view) => view.state.value)
  const input = $derived({
    id: `base-ui-${uid}`,
    field,
    form,
    labelable,
    scope: undefined,
    legendId: undefined,
  } as unknown as GroupFieldInput)
  if (instance.host.env === 'server') link.write(untrack(() => input))
  else {
    $effect.pre(() => link.write(input))
    $effect(() => {
      void [value.value, options(), labelable.labelId, input]
      untrack(() => (link.write(input), link.sync(input)))
    })
  }
}
