import { getContext, setContext, untrack } from 'svelte'
import { isGroupedItems } from '@hamur/ui-core'
import type { AnyInstance } from '@hamur/ui-core/primitive/index'
import { createVirtualizerHost, getVirtualizerValueKey } from '@hamur/ui-dom'
import type { SelectRuntime } from '@hamur/ui-dom/popups/selectRuntime'
import {
  SelectFieldLink,
  getSelectCollection,
  isSelectItemSelected,
  selectValueOf,
} from '@hamur/ui-dom/select'
import {
  useFieldContext,
  useFormContext,
  useIdScope,
  useLabelableContext,
  useLabelableId,
} from '../internals/internals.svelte'
import {
  provideOptionItem,
  requireOptionItem,
  requireRoot,
  useOptionGroup,
  useOptionGroupLabel,
  useExit,
  useOptionIndicator,
} from '../internals/options.svelte'
import type { Hooked } from '../internals/options.svelte'
import { useSelect } from '../internals/primitive.svelte'
import { NO_ITEMS, provideVirtualizerHost, useVirtualizerItem } from '../virtualizer/context.svelte'

type Props = Record<string | symbol, any>
type LabelIdUpdate = (current: string | undefined) => string | undefined

const idsKey = Symbol('SelectIds')
const arrowKey = Symbol('SelectScrollArrowDirection')

/** The root's id and the setter of its label's id, for the Trigger and the Label. */
export function useSelectIds() {
  const ids = getContext<
    { readonly id: string; setLabelId(update: LabelIdUpdate): void } | undefined
  >(idsKey)
  if (!ids) {
    throw new Error(
      'Base UI: SelectRootContext is missing. Select parts must be placed within <Select.Root>.',
    )
  }
  return ids
}

/** The trigger checks it is in a Select, and claims its own `id` as the Field's control id. */
export function useSelectTrigger(id: () => string | undefined) {
  requireRoot('select')
  useLabelableId({ id })
}

/** A scroll arrow wrapper names its direction for the part below it. */
export const provideScrollArrowDirection = (direction: 'up' | 'down') =>
  setContext(arrowKey, direction)
export const useScrollArrowDirection = () => getContext<'up' | 'down' | undefined>(arrowKey) ?? 'up'

/**
 * The trigger is the Field's control (`SelectFieldLink`): the root writes the Field's state in the
 * first pass and registers the select once the DOM follows its value. The Virtualizer registry of
 * the runtime is the host's, so a `Virtualizer` in the list shares it with the select.
 */
export function useSelectRoot(instance: AnyInstance, uid: string, options: () => Props) {
  useIdScope(uid)
  const field = useFieldContext()
  const form = useFormContext()
  const labelable = useLabelableContext()
  const api = instance.api as unknown as SelectRuntime
  const generated = useLabelableId({ id: () => options().id })
  let labelId = $state.raw<string | undefined>(undefined)
  setContext(idsKey, {
    get id() {
      return generated.value
    },
    setLabelId(update: LabelIdUpdate) {
      labelId = update(labelId)
    },
  })

  const link = new SelectFieldLink(instance)
  const value = useSelect(instance, selectValueOf)
  const scope = {
    get controlId() {
      return labelable.controlId
    },
    get labelId() {
      return labelable.labelId ?? labelId
    },
    registerControlId: labelable.provided ? labelable.registerControlId : undefined,
    resetControlId: labelable.resetControlId,
    getDescriptionProps: labelable.getDescriptionProps,
  }
  const input = $derived({
    id: generated.value,
    field,
    form,
    labelable: scope,
    scope: undefined,
    disabled: options().disabled,
  })
  if (instance.host.env === 'server') link.write(untrack(() => input) as never)
  else {
    $effect.pre(() => link.write(input as never))
    $effect(() => {
      void [value.value, options().disabled, labelId]
      link.sync(input as never)
    })
  }

  const state = $derived({
    collection: getSelectCollection(options().items) ?? NO_ITEMS,
    groups: (() => {
      const items = options().items
      return Array.isArray(items) && isGroupedItems(items) ? items : null
    })(),
    activeItem: null,
    columns: null,
  })
  provideVirtualizerHost(
    createVirtualizerHost({
      componentName: 'Select',
      itemAria: 'set',
      registry: api.virtualizer,
      getItemKey: (item: { value: unknown }, index: number) =>
        getVirtualizerValueKey(item.value, index),
    }),
    () => state,
  )
}

/** An item reads its virtualizer row and shares its value with its text and indicator. */
export function useSelectItem(slotProps: () => Props, rest: () => Props, uid: string): Hooked {
  requireRoot('select')
  const row = useVirtualizerItem()
  provideOptionItem(() => slotProps().value ?? null)
  return {
    slot: () => ({ ...slotProps(), key: uid, index: row?.current.index }),
    rest: () => ({ ...row?.current.elementProps, ...rest() }),
  }
}

export function useSelectItemText(_slotProps: () => Props, rest: () => Props): Hooked {
  requireRoot('select')
  requireOptionItem('select')
  return { slot: () => ({}), rest }
}

export const useSelectItemIndicator = (slotProps: () => Props, rest: () => Props, uid: string) =>
  useOptionIndicator(
    'select',
    (state, options, value) => isSelectItemSelected(state, options, value),
    slotProps,
    rest,
    uid,
  )

export const useSelectGroup = (slotProps: () => Props, rest: () => Props) =>
  useOptionGroup('select', slotProps, rest)

export const useSelectGroupLabel = (_slotProps: () => Props, rest: () => Props, uid: string) =>
  useOptionGroupLabel('select', rest, uid)

const upOf = (state: { scrollUp: boolean }) => state.scrollUp
const downOf = (state: { scrollDown: boolean }) => state.scrollDown

/** A scroll arrow stays mounted through its exit, after it stops being visible. */
export function useSelectScrollArrow(slotProps: () => Props, rest: () => Props): Hooked {
  const instance = requireRoot('select')
  const direction = useScrollArrowDirection()
  const visible = useSelect(instance, direction === 'up' ? upOf : downOf)
  return useExit(() => visible.value, slotProps, rest)
}
