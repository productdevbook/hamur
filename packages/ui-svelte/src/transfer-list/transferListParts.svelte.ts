import { getContext, onMount, setContext, untrack } from 'svelte'
import type { TransferListSide } from '@hamur/ui-core'
import type { AnyInstance } from '@hamur/ui-core/primitive/index'
import { createVirtualizerHost } from '@hamur/ui-dom'
import {
  TransferListFieldLink,
  isTransferListItemSelected,
  transferListShownOf,
} from '@hamur/ui-dom/transfer-list-primitive'
import type {
  TransferListApi,
  TransferListListView,
  TransferListView,
} from '@hamur/ui-dom/transfer-list-primitive'
import type { TransferListListApi } from '@hamur/ui-dom/transfer-list-primitive'
import { useDirection } from '../internals/direction.svelte'
import {
  provideDefaultFieldContext,
  provideDefaultLabelableContext,
  provideNoFieldset,
  useFieldContext,
  useFieldsetContext,
  useFormContext,
  useIdScope,
  useLabelableContext,
} from '../internals/internals.svelte'
import { attachRootAfterParts } from '../internals/lateRoot.svelte'
import { useExit } from '../internals/options.svelte'
import { useInstance, useSelect } from '../internals/primitive.svelte'
import { provideVirtualizerHost, useVirtualizerItem } from '../virtualizer/context.svelte'

type Props = Record<string | symbol, any>
type Hooked = { slot: () => Props; rest: () => Props }

const sideKey = Symbol('TransferListSide')
const itemKey = Symbol('TransferListItem')

interface SideContext {
  readonly side: TransferListSide
  readonly listId: string | undefined
  readonly emptyId: string | undefined
  readonly labelId: string | undefined
}

const FALLBACK: SideContext = {
  side: 'source',
  listId: undefined,
  emptyId: undefined,
  labelId: undefined,
}

/** What the Root's content needs of its Field, which the parts inside it no longer see. */
export interface TransferListFieldView {
  readonly field: ReturnType<typeof useFieldContext>
  readonly id: string
}

const fields = new WeakMap<AnyInstance, TransferListFieldView>()
export const fieldOf = (instance: AnyInstance) => fields.get(instance)!

/** The instance of the enclosing Transfer List, or the error of a part outside a Root. */
export function requireRoot(): AnyInstance {
  const instance = useInstance('transfer-list')
  if (!instance) {
    throw new Error(
      'Base UI: TransferListRootContext is missing. TransferList parts must be placed within <TransferList.Root>.',
    )
  }
  return instance
}

/** The Root's `direction` and whether the author passed `onValueChange`, for the read-only warning. */
export function useTransferListRootOptions(_uid: string, authored: () => Props) {
  const direction = useDirection()
  return () => ({
    direction: direction.value,
    hasValueChangeHandler: authored().onValueChange !== undefined,
  })
}

/**
 * The Root is its Field's control: the link registers the value and follows each commit, then
 * the controller syncs after the parts. It attaches after the Lists and Items it holds, and the
 * parts inside it are not the Field's.
 */
export function useTransferListRoot(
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
  const api = instance.api as unknown as TransferListApi
  const link = new TransferListFieldLink(instance)
  const value = useSelect(instance, (state: TransferListView) => state.value)
  const snapshot = useSelect(instance, (state: TransferListView) => state.snapshot)
  const queries = useSelect(instance, (state: TransferListView) => state.queries)
  const id = $derived((restProps().id as string | undefined) ?? `base-ui-${uid}`)
  const input = $derived({
    id,
    field,
    form,
    labelable,
    scope: undefined,
    legendId: fieldset?.legendId,
  })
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
      void [
        value.value,
        snapshot.value,
        queries.value,
        options(),
        labelable.labelId,
        labelable.messageIds,
      ]
      void [fieldset?.legendId, field.state]
      untrack(() => {
        link.write(input as never)
        link.sync(input as never)
        api.sync()
      })
    })
  }
  provideDefaultFieldContext()
  provideDefaultLabelableContext()
  provideNoFieldset()
  return restProps
}

/** The side a Source or Target gives the parts inside it, with the ids its parts name each other by. */
function useSide(side: TransferListSide, uid: string, slotProps: () => Props, rest: () => Props) {
  requireRoot()
  const base = `base-ui-${uid}`
  setContext<SideContext>(sideKey, {
    side,
    listId: `${base}-list`,
    emptyId: `${base}-empty`,
    labelId: `${base}-label`,
  })
  return { slot: slotProps, rest }
}

export const useTransferListSource = (slotProps: () => Props, rest: () => Props, uid: string) =>
  useSide('source', uid, slotProps, rest)

export const useTransferListTarget = (slotProps: () => Props, rest: () => Props, uid: string) =>
  useSide('target', uid, slotProps, rest)

/** The enclosing side; outside one the part warns and takes the source side, as before. */
export function useTransferListSide(part: string, instance: AnyInstance): SideContext {
  const context = getContext<SideContext | undefined>(sideKey)
  if (context === undefined) {
    onMount(() => (instance.api as unknown as TransferListApi).controller.warnPartOutsideSide(part))
  }
  return context ?? FALLBACK
}

export function useTransferListLabel(
  slotProps: () => Props,
  rest: () => Props,
  uid: string,
): Hooked {
  const side = useTransferListSide('Label', requireRoot())
  return {
    slot: () => ({ ...slotProps(), key: uid, side: side.side }),
    rest: () => ({ ...rest(), id: rest().id ?? side.labelId }),
  }
}

export function useTransferListFilter(
  slotProps: () => Props,
  rest: () => Props,
  uid: string,
): Hooked {
  const side = useTransferListSide('Filter', requireRoot())
  return {
    slot: () => ({ ...slotProps(), key: uid, side: side.side, listId: side.listId }),
    rest: () => ({ ...rest(), id: rest().id ?? `base-ui-${uid}` }),
  }
}

export function useTransferListEmpty(
  slotProps: () => Props,
  rest: () => Props,
  uid: string,
): Hooked {
  const side = useTransferListSide('Empty', requireRoot())
  return {
    slot: () => ({ ...slotProps(), key: uid, side: side.side, emptyId: side.emptyId }),
    rest,
  }
}

/**
 * An Action's own name goes to the slot, which writes the default one only while it has none. A
 * wrapper's `aria-disabled` (a Toolbar.Button's) gives way to whether the action applies.
 */
export function useTransferListAction(
  slotProps: () => Props,
  rest: () => Props,
  uid: string,
): Hooked {
  requireRoot()
  return {
    slot: () => ({
      ...slotProps(),
      key: uid,
      'aria-label': rest()['aria-label'],
      'aria-labelledby': rest()['aria-labelledby'],
      'aria-disabled': rest()['aria-disabled'],
    }),
    rest: () => {
      const { 'aria-disabled': _, ...others } = rest()
      return others
    },
  }
}

/** The List's `root`, `side` and ids, and whether the author passed `onSelectionChange`. */
export function useTransferListListOptions(authored: () => Props) {
  const root = requireRoot()
  const side = useTransferListSide('List', root)
  return () => ({
    root,
    side: side.side,
    listId: side.listId,
    emptyId: side.emptyId,
    hasSelectionChangeHandler: authored().onSelectionChange !== undefined,
  })
}

/** The List shares its Virtualizer registry with a `Virtualizer` among its items. */
export function useTransferListList(instance: AnyInstance, restProps: () => Props) {
  const api = instance.api as unknown as TransferListListApi
  const shown = useSelect(instance, transferListShownOf)
  const state = $derived({ collection: shown.value, groups: null, activeItem: null, columns: null })
  provideVirtualizerHost(
    createVirtualizerHost({
      componentName: 'TransferList',
      itemAria: 'set',
      registry: api.virtualizer,
    }),
    () => state,
  )
  return restProps
}

/** The instance of the enclosing List, or the error of an Item outside one. */
export function requireList(): AnyInstance {
  const instance = useInstance('transfer-list-list')
  if (!instance) {
    throw new Error(
      'Base UI: ListboxRootContext is missing. Listbox parts must be placed within <Listbox.Root>.',
    )
  }
  return instance
}

/** An Item reads its virtualizer row and shares its value with its indicator. */
export function useTransferListItem(
  slotProps: () => Props,
  rest: () => Props,
  uid: string,
): Hooked {
  requireRoot()
  requireList()
  const row = useVirtualizerItem()
  setContext(itemKey, {
    get value() {
      return slotProps().value ?? null
    },
  })
  return {
    slot: () => {
      const own = slotProps()
      return { ...own, key: uid, index: own.index ?? row?.current.index }
    },
    rest: () => ({ ...row?.current.elementProps, ...rest() }),
  }
}

export function useTransferListItemText(
  _slotProps: () => Props,
  rest: () => Props,
  uid: string,
): Hooked {
  requireRoot()
  requireList()
  return { slot: () => ({ key: uid }), rest }
}

/** The indicator stays mounted through its exit while its Item stops being selected. */
export function useTransferListItemIndicator(
  slotProps: () => Props,
  rest: () => Props,
  uid: string,
): Hooked {
  requireRoot()
  const list = requireList()
  const item = getContext<{ readonly value: unknown } | undefined>(itemKey)
  if (!item) {
    throw new Error(
      'Base UI: ListboxItemContext is missing. ListboxItem parts must be placed within <Listbox.Item>.',
    )
  }
  const selected = useSelect(list, (state: TransferListListView) =>
    isTransferListItemSelected(state, item.value),
  )
  return useExit(
    () => selected.value,
    () => ({ ...slotProps(), key: uid, value: item.value }),
    rest,
  )
}
