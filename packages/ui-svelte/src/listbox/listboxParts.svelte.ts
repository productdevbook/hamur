import { onDestroy, untrack } from 'svelte'
import type { AnyInstance } from '@hamur/ui-core/primitive/index'
import { createVirtualizerHost } from '@hamur/ui-dom'
import {
  ListboxFieldLink,
  ListboxNameCheck,
  isListboxValueSelected,
  listboxValueOf,
} from '@hamur/ui-dom/listbox'
import type { ListboxApi } from '@hamur/ui-dom/listbox'
import { useDirection } from '../internals/direction.svelte'
import {
  useFieldContext,
  useFieldsetContext,
  useFormContext,
  useIdScope,
  useLabelableContext,
} from '../internals/internals.svelte'
import {
  provideOptionItem,
  requireRoot,
  useOptionGroup,
  useOptionGroupLabel,
  useOptionIndicator,
} from '../internals/options.svelte'
import type { Hooked } from '../internals/options.svelte'
import { useSelect } from '../internals/primitive.svelte'
import { NO_ITEMS, provideVirtualizerHost, useVirtualizerItem } from '../virtualizer/context.svelte'

type Props = Record<string | symbol, any>

/**
 * The list is its Field's control: the link writes the Field's state in the first pass and
 * registers the list once the DOM follows its value. The Virtualizer registry of the primitive's
 * api is the host's, so a `Virtualizer` among the items shares it with the list.
 */
export function useListboxRoot(
  instance: AnyInstance,
  uid: string,
  options: () => Props,
  restProps: () => Props,
) {
  useIdScope(uid)
  const field = useFieldContext()
  const form = useFormContext()
  const labelable = useLabelableContext()
  const fieldset = useFieldsetContext()
  const direction = useDirection()
  const api = instance.api as unknown as ListboxApi
  const link = new ListboxFieldLink(instance)
  const value = useSelect(instance, listboxValueOf)
  const input = $derived({
    id: (restProps().id as string | undefined) ?? `base-ui-${uid}`,
    field,
    form,
    labelable,
    scope: undefined,
    legendId: fieldset?.legendId,
  })
  if (instance.host.env === 'server') link.write(untrack(() => input))
  else {
    $effect.pre(() => {
      link.write(input)
      api.setRtl(direction.value === 'rtl')
    })
    $effect(() => {
      void [value.value, options().disabled]
      link.sync(input)
    })
  }

  const check = new ListboxNameCheck()
  onDestroy(() => check.dispose())
  $effect(() => {
    const rest = restProps()
    check.check(
      labelable.labelId ?? fieldset?.legendId ?? rest['aria-labelledby'] ?? rest['aria-label'],
    )
  })

  const state = $derived({
    collection: options().items ?? NO_ITEMS,
    groups: null,
    activeItem: null,
    columns: null,
  })
  provideVirtualizerHost(
    createVirtualizerHost({ componentName: 'Listbox', itemAria: 'set', registry: api.virtualizer }),
    () => state,
  )
  return restProps
}

/** An item reads its virtualizer row (index and aria) and shares its value with its indicator. */
export function useListboxItem(slotProps: () => Props, rest: () => Props, uid: string): Hooked {
  requireRoot('listbox')
  const row = useVirtualizerItem()
  provideOptionItem(() => slotProps().value ?? null)
  return {
    slot: () => {
      const own = slotProps()
      return { ...own, key: uid, index: own.index ?? row?.current.index }
    },
    rest: () => ({ ...row?.current.elementProps, ...rest() }),
  }
}

export const useListboxItemIndicator = (slotProps: () => Props, rest: () => Props, uid: string) =>
  useOptionIndicator(
    'listbox',
    (state, options, value) =>
      isListboxValueSelected(state, options, value, listboxValueOf(state, options)),
    slotProps,
    rest,
    uid,
  )

export const useListboxGroup = (slotProps: () => Props, rest: () => Props) =>
  useOptionGroup('listbox', slotProps, rest)

export const useListboxGroupLabel = (_slotProps: () => Props, rest: () => Props, uid: string) =>
  useOptionGroupLabel('listbox', rest, uid)
