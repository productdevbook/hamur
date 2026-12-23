import { untrack } from 'svelte'
import type { AnyInstance } from '@hamur/ui-core/primitive/index'
import { AvailabilityGridFieldLink, availabilityGridModel } from '@hamur/ui-dom/availability-grid'
import { useDirection } from '../internals/direction.svelte'
import {
  useFieldContext,
  useFormContext,
  useIdScope,
  useLabelableContext,
} from '../internals/internals.svelte'
import { useView } from '../internals/primitive-form.svelte'
import { useInstance } from '../internals/primitive.svelte'

type Props = Record<string | symbol, any>

const MISSING =
  'Base UI: AvailabilityGridRootContext is missing. AvailabilityGrid parts must be placed within <AvailabilityGrid.Root>.'

/** The instance of the grid the part is placed in, or the error a part outside a Root throws. */
export function useAvailabilityGridInstance() {
  const instance = useInstance('availability-grid')
  if (!instance) throw new Error(MISSING)
  return instance
}

export const selectAvailabilityGridModel = (state: unknown, options: unknown) =>
  availabilityGridModel(state, options)

/** The options the Root fills from its context: the text direction. */
export function useAvailabilityGridRootOptions(uid: string) {
  useIdScope(uid)
  const direction = useDirection()
  return () => ({ direction: direction.value })
}

/** The Root is its Field's control: the link registers the ranges and follows each commit. */
export function useAvailabilityGridRoot(
  instance: AnyInstance,
  uid: string,
  options: () => Props,
  restProps: () => Props,
) {
  const field = useFieldContext()
  const form = useFormContext()
  const labelable = useLabelableContext()
  const link = new AvailabilityGridFieldLink(instance)
  const value = useView(instance, (view) => (view.state as { value: unknown }).value)
  const input = $derived({
    id: `base-ui-${uid}`,
    field,
    form,
    labelable,
    scope: undefined,
  })
  if (instance.host.env === 'server') link.write(untrack(() => input))
  else {
    $effect.pre(() => link.write(input))
    $effect(() => {
      void [value.value, options(), labelable.labelId]
      // The label registers in the same flush: the link reads its id through a write first.
      untrack(() => (link.write(input), link.sync(input)))
    })
  }
  return restProps
}

/** A part rendered once per key: its `$props.id()` is its key. */
export function useAvailabilityGridKeyed(slotProps: () => Props, rest: () => Props, uid: string) {
  useAvailabilityGridInstance()
  return { slot: () => ({ ...slotProps(), key: uid }), rest }
}
