import { getContext, setContext, untrack } from 'svelte'
import type { AnyInstance } from '@hamur/ui-core/primitive/index'
import { defaultItemEquality } from '@hamur/ui-core'
import { createVirtualizerHost } from '@hamur/ui-dom'
import { pickerPopoverOf } from '@hamur/ui-dom/picker-primitive'
import type { GroupFieldInput } from '@hamur/ui-dom/primitive/groupField'
import { TreeSelectFieldLink } from '@hamur/ui-dom/tree-select'
import type { TreeSelectApi } from '@hamur/ui-dom/tree-select'
import { treeValueOf } from '@hamur/ui-dom/tree'
import type { TreeApi, TreeOptions, TreeView } from '@hamur/ui-dom/tree'
import { useDirection } from '../internals/direction.svelte'
import {
  useBaseUiId,
  useFieldContext,
  useFieldsetContext,
  useFormContext,
  useIdScope,
  useLabelableContext,
} from '../internals/internals.svelte'
import { provideInstance, useInstance, useSelect } from '../internals/primitive.svelte'
import { usePopoverRootContext } from '../popover/context'
import { getItemKey } from '../tree/treeParts.svelte'
import { NO_ITEMS, provideVirtualizerHost } from '../virtualizer/context.svelte'

type Props = Record<string | symbol, any>

const MISSING =
  'Base UI: TreeSelectRootContext is missing. TreeSelect parts must be placed within <TreeSelect.Root>.'

export const treeSelectApi = (instance: AnyInstance) => instance.api as unknown as TreeSelectApi

/** The instance of the tree select the part is placed in, or the error a part outside a Root throws. */
export function useTreeSelectInstance() {
  const instance = useInstance('tree-select')
  if (!instance) throw new Error(MISSING)
  return instance
}

/** What the Root outside the Popover shares with the tree select inside it: its instance and its hidden input. */
export class TreeSelectShared {
  instance: AnyInstance | undefined
  input = $state.raw<HTMLInputElement | null>(null)
  id = $state.raw<string>('')
}

const sharedKey = Symbol('TreeSelectShared')
const rootKey = Symbol('TreeSelectRoot')

export function provideTreeSelectShared() {
  const shared = new TreeSelectShared()
  setContext(sharedKey, shared)
  return shared
}

export const useTreeSelectShared = () => getContext<TreeSelectShared>(sharedKey)

/**
 * The options the Root fills from the Popover around it (the primitive's `internal` ones): its
 * open state and store, and the text direction.
 */
export function useTreeSelectRootOptions(uid: string, rest: () => Props) {
  useIdScope(uid)
  setContext(rootKey, rest)
  const direction = useDirection()
  const store = usePopoverRootContext()
  const open = store.use('open')
  const popover = pickerPopoverOf(store)
  return () => ({ open: Boolean(open.value), popover, direction: direction.value })
}

/**
 * The Root is its Field's control: the link registers the value and follows each commit, and the
 * form follows the hidden input. The tree's parts find the instance as Tree's.
 */
export function useTreeSelectRoot(instance: AnyInstance, options: () => Props) {
  provideInstance(instance, 'tree')
  const shared = getContext<TreeSelectShared>(sharedKey)
  const rest = getContext<() => Props>(rootKey)
  const api = instance.api as unknown as TreeApi
  const field = useFieldContext()
  const form = useFormContext()
  const labelable = useLabelableContext()
  const fieldset = useFieldsetContext()
  const link = new TreeSelectFieldLink(instance)
  const value = useSelect(instance, (state: TreeView, own: TreeOptions) => treeValueOf(state, own))
  const revision = useSelect(instance, (state: TreeView) => state.revision)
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
      void [value.value, revision.value, options(), labelable.labelId, input]
      void shared?.input
      untrack(() => {
        link.write(input)
        link.sync(input)
        api.controller.syncForm(shared?.input ?? null)
      })
    })
  }
}

/** Clear is named "Clear" unless the author gives it content. */
export function useTreeSelectClear(slotProps: () => Props, rest: () => Props) {
  return {
    slot: () => ({ ...slotProps(), hasChildren: rest().children != null }),
    rest,
  }
}

/**
 * The Tree shares the tree's Virtualizer registry with a `Virtualizer` among its children; the
 * active row is the highlighted one while an Input is bound.
 */
export function useTreeSelectHost(instance: AnyInstance) {
  const api = instance.api as unknown as TreeApi
  const revision = useSelect(instance, (state: TreeView) => state.revision)
  const expanded = useSelect(instance, (state: TreeView) => state.expanded)
  const active = useSelect(instance, (state: TreeView) => state.hostActive)
  const items = useSelect(instance, (_: TreeView, options: TreeOptions) => options.items)
  const hasInput = useSelect(instance, (state: { hasInput: boolean }) => state.hasInput)
  const isEqual = useSelect(
    instance,
    (_: unknown, options: TreeOptions) => options.isItemEqualToValue,
  )
  const state = $derived.by(() => {
    void [revision.value, expanded.value]
    const rows = active.value && items.value ? api.controller.getRows() : null
    const highlighted = api.controller.getHighlightedValue()
    const equal = isEqual.value ?? defaultItemEquality
    const index =
      rows && hasInput.value && highlighted !== undefined
        ? rows.findIndex((row) => equal(row.value, highlighted))
        : -1
    return {
      collection: rows ?? NO_ITEMS,
      groups: null,
      activeItem: index === -1 ? null : { index, scroll: false },
      columns: null,
    }
  })
  provideVirtualizerHost(
    createVirtualizerHost({
      componentName: 'TreeSelect',
      itemAria: 'none',
      registry: api.virtualizer,
      getItemKey,
    }),
    () => state,
  )
}
