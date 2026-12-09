import { getContext, setContext, untrack } from 'svelte'
import { defaultItemEquality } from '@hamur/ui-core'
import type { CascaderColumn } from '@hamur/ui-core'
import type { AnyInstance } from '@hamur/ui-core/primitive/index'
import { warnCascaderPartOutsideRoot } from '@hamur/ui-dom'
import { CascaderFieldLink } from '@hamur/ui-dom/cascader'
import type {
  CascaderApi,
  CascaderItemRow,
  CascaderOptions,
  CascaderView,
} from '@hamur/ui-dom/cascader'
import { pickerPopoverOf } from '@hamur/ui-dom/picker-primitive'
import type { GroupFieldInput } from '@hamur/ui-dom/primitive/groupField'
import { cascaderValueOf } from '@hamur/ui-dom/cascader'
import { useDirection } from '../internals/direction.svelte'
import {
  useBaseUiId,
  useFieldContext,
  useFieldsetContext,
  useFormContext,
  useIdScope,
  useLabelableContext,
  useRegisteredLabelId,
} from '../internals/internals.svelte'
import { renderNothingOutside } from '../internals/outside'
import { useInstance, useSelect } from '../internals/primitive.svelte'
import { usePopoverRootContext } from '../popover/context'
import {
  NO_ITEMS,
  provideVirtualizerHost,
  useVirtualizerHost,
  useVirtualizerItem,
} from '../virtualizer/context.svelte'

type Props = Record<string | symbol, any>
type Hooked = { slot: () => Props; rest: () => Props }

export const cascaderApi = (instance: AnyInstance) => instance.api as unknown as CascaderApi

const PARTS: Record<string, string> = {
  label: 'Label',
  value: 'Value',
  icon: 'Icon',
  clear: 'Clear',
  input: 'Input',
  columns: 'Columns',
  columnsStatus: 'Columns',
  column: 'Column',
  item: 'Item',
  itemText: 'ItemText',
  itemIndicator: 'ItemIndicator',
  itemIcon: 'ItemIcon',
  empty: 'Empty',
}

/** A part of the cascader outside a Root warns and renders nothing. */
renderNothingOutside('cascader', (slot) => warnCascaderPartOutsideRoot(PARTS[slot] ?? slot))

/** The instance of the cascader the part is placed in; outside a Root it warns once. */
export function useCascaderInstance(part: string) {
  const instance = useInstance('cascader')
  if (!instance) warnCascaderPartOutsideRoot(part)
  return instance
}

/** What the Root outside the Popover shares with the cascader inside it. */
export class CascaderShared {
  instance: AnyInstance | undefined
  input = $state.raw<HTMLInputElement | null>(null)
  id = $state.raw<string>('')
}

const sharedKey = Symbol('CascaderShared')
const rootKey = Symbol('CascaderRoot')
const popupKey = Symbol('CascaderPopup')
const columnsKey = Symbol('CascaderColumns')
const columnKey = Symbol('CascaderColumn')
const rowKey = Symbol('CascaderItemRow')

export function provideCascaderShared() {
  const shared = new CascaderShared()
  setContext(sharedKey, shared)
  return shared
}

export const useCascaderShared = () => getContext<CascaderShared>(sharedKey)

/** Marks the parts inside `Cascader.Popup`: the columns are inline otherwise. */
export const provideCascaderPopup = () => setContext(popupKey, true)
const inPopup = () => Boolean(getContext<boolean | undefined>(popupKey))

/**
 * The options the Root fills from the Popover around it (the primitive's `internal` ones): its
 * open state and store, and the text direction.
 */
export function useCascaderRootOptions(uid: string, rest: () => Props) {
  useIdScope(uid)
  setContext(rootKey, rest)
  const direction = useDirection()
  const store = usePopoverRootContext()
  const open = store.use('open')
  const popover = pickerPopoverOf(store)
  return () => ({ open: Boolean(open.value), popover, direction: direction.value })
}

/**
 * The Root is its Field's control: the link registers the value and follows each commit; the
 * cascader's loads, its entering of a loaded parent and its focus and scroll follow it too.
 */
export function useCascaderRoot(instance: AnyInstance, options: () => Props) {
  const shared = getContext<CascaderShared>(sharedKey)
  const rest = getContext<() => Props>(rootKey)
  const api = cascaderApi(instance)
  const field = useFieldContext()
  const form = useFormContext()
  const labelable = useLabelableContext()
  const fieldset = useFieldsetContext()
  const link = new CascaderFieldLink(instance)
  const value = useSelect(instance, (state: CascaderView, own: CascaderOptions) =>
    cascaderValueOf(state, own),
  )
  const revision = useSelect(instance, (state: CascaderView) => state.revision)
  const inputValue = useSelect(instance, (state: CascaderView) => state.inputValue)
  const hasInput = useSelect(instance, (state: CascaderView) => state.hasInput)
  const open = useSelect(instance, (_: CascaderView, own: CascaderOptions) => own.open)
  const generated = useBaseUiId(() => rest().id as string | undefined)
  if (shared) {
    shared.instance = instance
    // svelte-ignore state_referenced_locally
    shared.id = generated.value
  }
  const input = $derived({
    id: generated.value,
    field,
    form,
    labelable,
    scope: undefined,
    legendId: fieldset?.legendId,
  } as unknown as GroupFieldInput)
  if (instance.host.env === 'server') link.write(untrack(() => input))
  else {
    $effect.pre(() => {
      if (shared) shared.id = generated.value
      link.write(input)
    })
    $effect(() => {
      void [value.value, revision.value, inputValue.value, hasInput.value, open.value, options()]
      void [labelable.labelId, input, shared?.input]
      untrack(() => {
        link.write(input)
        link.sync(input)
        api.controller.syncForm(shared?.input ?? null)
        api.sync()
      })
    })
  }
}

const inert = (rest: () => Props): Hooked => ({ slot: () => ({}), rest })

/** A Label is the cascader's label: its id names the Trigger and the Columns. */
export function useCascaderLabel(slotProps: () => Props, rest: () => Props, uid: string): Hooked {
  const instance = useInstance('cascader')
  if (!instance) return inert(rest)
  useIdScope(uid)
  const api = cascaderApi(instance)
  let current: string | undefined
  const id = useRegisteredLabelId(
    () => rest().id as string | undefined,
    (update) => api.setLabelId((current = update(current))),
  )
  return {
    slot: slotProps,
    rest: () => ({ ...rest(), id: id.value }),
  }
}

/** The Value's id is the author's, else generated: it names the Trigger. */
export function useCascaderValue(slotProps: () => Props, rest: () => Props, uid: string): Hooked {
  if (!useInstance('cascader')) return inert(rest)
  useIdScope(uid)
  const id = useBaseUiId(() => rest().id as string | undefined)
  return { slot: () => ({ ...slotProps(), id: id.value }), rest }
}

/** Clear is named "Clear" unless the author gives it content. */
export function useCascaderClear(slotProps: () => Props, rest: () => Props): Hooked {
  if (!useInstance('cascader')) return inert(rest)
  return { slot: () => ({ ...slotProps(), hasChildren: rest().children != null }), rest }
}

/** An Input in the popup points into the columns only while it is open. */
export function useCascaderInput(slotProps: () => Props, rest: () => Props): Hooked {
  if (!useInstance('cascader')) return inert(rest)
  const popup = inPopup()
  return { slot: () => ({ ...slotProps(), inPopup: popup }), rest }
}

/** The Columns' id, which the columns and the items inside name their ids and `aria-owns` after. */
export function provideCascaderColumns(id: () => string) {
  setContext(columnsKey, {
    get treeId() {
      return id()
    },
  })
}
export const useCascaderColumnsId = () =>
  getContext<{ readonly treeId: string } | undefined>(columnsKey)?.treeId

export const isCascaderInPopup = inPopup

/**
 * A Column keys its binding, shares the Virtualizer registry of its level with the controller, and
 * gives the Items inside it its column and a host whose active row is the highlighted item.
 */
export function useCascaderColumn(slotProps: () => Props, rest: () => Props, uid: string): Hooked {
  const instance = useInstance('cascader')
  if (!instance) return inert(rest)
  const api = cascaderApi(instance)
  const columns = getContext<{ readonly treeId: string } | undefined>(columnsKey)
  const column = $derived(slotProps().column as CascaderColumn)
  const virtualizer = useVirtualizerHost({ componentName: 'Cascader', itemAria: 'set' })
  const level = $derived(column.results ? 1 : column.level)
  $effect(() => api.columns.add(level, virtualizer.registry))
  const revision = useSelect(instance, (state: CascaderView) => state.revision)
  const equal = useSelect(
    instance,
    (_: unknown, options: CascaderOptions) => options.isItemEqualToValue,
  )
  const state = $derived.by(() => {
    void revision.value
    const highlighted = api.controller.getHighlightedValue()
    const isEqual = equal.value ?? defaultItemEquality
    const activeIndex =
      virtualizer.active && highlighted !== undefined
        ? column.items.findIndex((item) => isEqual(item, highlighted))
        : -1
    return {
      collection: column.items ?? NO_ITEMS,
      groups: null,
      activeItem: activeIndex === -1 ? null : { index: activeIndex, scroll: false },
      columns: null,
    }
  })
  provideVirtualizerHost(virtualizer.host, () => state)
  setContext(columnKey, {
    get column() {
      return column
    },
  })
  return { slot: () => ({ ...slotProps(), key: uid, treeId: columns?.treeId }), rest }
}

/** An Item's id is the author's, else generated; the parts inside it get its row. */
export function useCascaderItem(slotProps: () => Props, rest: () => Props, uid: string): Hooked {
  if (!useInstance('cascader')) return inert(rest)
  useIdScope(uid)
  const columns = getContext<{ readonly treeId: string } | undefined>(columnsKey)
  const inColumn = getContext<{ readonly column: CascaderColumn } | undefined>(columnKey)
  const id = useBaseUiId(() => rest().id as string | undefined)
  useVirtualizerItem()
  const row = $derived<CascaderItemRow>({ value: slotProps().value, column: inColumn?.column })
  setContext(rowKey, {
    get row() {
      return row
    },
  })
  return {
    slot: () => ({
      ...slotProps(),
      key: uid,
      id: id.value,
      column: inColumn?.column,
      treeId: columns?.treeId,
    }),
    rest,
  }
}

/** A part inside an Item: keyed by its own id, with the Item's row. */
export function useCascaderItemPart(
  slotProps: () => Props,
  rest: () => Props,
  uid: string,
): Hooked {
  if (!useInstance('cascader')) return inert(rest)
  const context = getContext<{ readonly row: CascaderItemRow } | undefined>(rowKey)
  return { slot: () => ({ ...slotProps(), key: uid, row: context?.row }), rest }
}

/** The Item's row, for the parts that render its text. */
export const useCascaderRow = () =>
  getContext<{ readonly row: CascaderItemRow } | undefined>(rowKey)
