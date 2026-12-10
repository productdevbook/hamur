import { getContext, setContext, untrack } from 'svelte'
import type { AnyInstance } from '@hamur/ui-core/primitive/index'
import { SortableListFieldLink } from '@hamur/ui-dom/sortable-list'
import type { SortableListApi } from '@hamur/ui-dom/sortable-list'
import { useDirection } from '../internals/direction.svelte'
import {
  provideDefaultFieldContext,
  provideDefaultLabelableContext,
  provideNoFieldset,
  useFieldContext,
  useFormContext,
  useIdScope,
  useLabelableContext,
} from '../internals/internals.svelte'
import { attachRootAfterParts } from '../internals/lateRoot.svelte'
import { useView } from '../internals/primitive-form.svelte'

type Props = Record<string | symbol, any>
type Hooked = { slot: () => Props; rest: () => Props }

const itemKey = Symbol('SortableListItem')

interface ItemContext {
  readonly value: unknown
  readonly itemDisabled: boolean
}

/** What the Root's content needs of its Field, which the parts inside it no longer see. */
export interface SortableListFieldView {
  readonly field: ReturnType<typeof useFieldContext>
  readonly id: string
}

const fields = new WeakMap<AnyInstance, SortableListFieldView>()
export const fieldOf = (instance: AnyInstance) => fields.get(instance)!

/** The Root's `direction` option: the text direction of the provider above it. */
export function useSortableListRootOptions(_uid: string) {
  const direction = useDirection()
  return () => ({ direction: direction.value })
}

/**
 * The Root is its Field's control: the link registers the value and follows each commit, then
 * the controller runs after the parts. The parts inside it are not the Field's.
 */
export function useSortableListRoot(
  instance: AnyInstance,
  uid: string,
  options: () => Props,
  restProps: () => Props,
) {
  useIdScope(uid)
  const field = useFieldContext()
  const form = useFormContext()
  const labelable = useLabelableContext()
  const api = instance.api as unknown as SortableListApi
  const link = new SortableListFieldLink(instance)
  const value = useView(instance, (view) => view.state.value)
  const snapshot = useView(instance, (view) => view.state.snapshot)
  const id = $derived((restProps().id as string | undefined) ?? `base-ui-${uid}`)
  const input = $derived({ id, field, form, labelable, scope: undefined })
  fields.set(instance, {
    field,
    get id() {
      return id
    },
  })
  attachRootAfterParts(instance)
  if (instance.host.env === 'server') link.write(untrack(() => input) as never)
  else {
    $effect.pre(() => link.write(input as never))
    $effect(() => {
      void [value.value, snapshot.value, options(), labelable.labelId, labelable.messageIds]
      untrack(() => {
        link.write(input as never)
        link.sync(input as never)
        api.afterRender()
      })
    })
  }
  provideDefaultFieldContext()
  provideDefaultLabelableContext()
  provideNoFieldset()
  return restProps
}

/** An Item shares its value and its own `disabled` with the Handle and the MoveButtons inside it. */
export function useSortableListItem(
  slotProps: () => Props,
  rest: () => Props,
  uid: string,
): Hooked {
  setContext<ItemContext>(itemKey, {
    get value() {
      return slotProps().value
    },
    get itemDisabled() {
      return Boolean(slotProps().disabled)
    },
  })
  return { slot: () => ({ ...slotProps(), key: uid }), rest }
}

/** A Handle or a MoveButton: its Item's value, none outside an Item; the author's name goes to the slot. */
export function useSortableListItemPart(
  slotProps: () => Props,
  rest: () => Props,
  uid: string,
): Hooked {
  const item = getContext<ItemContext | undefined>(itemKey)
  return {
    slot: () => ({
      ...slotProps(),
      key: uid,
      'aria-label': rest()['aria-label'],
      'aria-labelledby': rest()['aria-labelledby'],
      item: item?.value,
      inItem: item !== undefined,
      itemDisabled: item?.itemDisabled,
    }),
    rest,
  }
}
