import { getContext, setContext, untrack } from 'svelte'
import type { AnyInstance } from '@hamur/ui-core/primitive/index'
import { isRepeaterItemRemoved } from '@hamur/ui-dom/repeater'
import type { RepeaterApi, RepeaterOptions, RepeaterView } from '@hamur/ui-dom/repeater'
import { useDirection } from '../internals/direction.svelte'
import { provideFieldset, useFieldsetContext, useIdScope } from '../internals/internals.svelte'
import { attachRootAfterParts } from '../internals/lateRoot.svelte'
import { useView } from '../internals/primitive-form.svelte'
import { useInstance } from '../internals/primitive.svelte'

type Props = Record<string | symbol, any>
type Hooked = { slot: () => Props; rest: () => Props }

const itemKey = Symbol('RepeaterItem')

/** The Root's `direction` and the `disabled` of a Fieldset around it. */
export function useRepeaterRootOptions(_uid: string) {
  const direction = useDirection()
  const fieldset = useFieldsetContext()
  return () => ({ direction: direction.value, parentDisabled: Boolean(fieldset?.disabled) })
}

export function useRepeaterRoot(
  instance: AnyInstance,
  uid: string,
  options: () => Props,
  restProps: () => Props,
) {
  useIdScope(uid)
  const api = instance.api as unknown as RepeaterApi
  const value = useView(instance, (view) => view.state.value)
  const removal = useView(instance, (view) => view.state.removal)
  attachRootAfterParts(instance)
  if (instance.host.env !== 'server') {
    $effect(() => {
      void [value.value, removal.value, options()]
      untrack(() => api.afterRender())
    })
  }
  return restProps
}

/** An Item shares its value with its buttons, and disables the fields of a removed row. */
export function useRepeaterItem(slotProps: () => Props, rest: () => Props, uid: string): Hooked {
  const instance = useInstance('repeater')!
  const parent = useFieldsetContext()
  const value = useView(instance, (view) => view.state.value)
  const removal = useView(instance, (view) => view.state.removal)
  const removed = $derived.by(() => {
    const item = slotProps().value
    return isRepeaterItemRemoved(
      { value: value.value, removal: removal.value } as unknown as RepeaterView,
      instance.options as unknown as RepeaterOptions,
      item,
    )
  })
  setContext(itemKey, {
    get value() {
      return slotProps().value
    },
  })
  provideFieldset({
    get disabled() {
      return removed || Boolean(parent?.disabled)
    },
    get legendId() {
      return parent?.legendId
    },
    setLegendId: (update) => parent?.setLegendId(update),
  })
  return { slot: () => ({ ...slotProps(), key: uid }), rest }
}

/** A Remove, Handle or MoveButton: its Item's value, none outside an Item. */
export function useRepeaterItemPart(
  slotProps: () => Props,
  rest: () => Props,
  uid: string,
): Hooked {
  const item = getContext<{ readonly value: unknown } | undefined>(itemKey)
  return {
    slot: () => ({
      ...slotProps(),
      key: uid,
      'aria-label': rest()['aria-label'],
      'aria-labelledby': rest()['aria-labelledby'],
      item: item?.value,
      inItem: item !== undefined,
    }),
    rest,
  }
}
