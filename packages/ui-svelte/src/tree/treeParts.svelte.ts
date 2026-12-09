import { getContext, onDestroy, setContext, untrack } from 'svelte'
import type { AnyInstance } from '@hamur/ui-core/primitive/index'
import { createVirtualizerHost, getVirtualizerValueKey } from '@hamur/ui-dom'
import {
  TreeFieldLink,
  TreeNameCheck,
  getTreeRowInfo,
  isTreeRowOn,
  treeValueOf,
} from '@hamur/ui-dom/tree'
import type { TreeApi, TreeItemRow, TreeOptions, TreeView } from '@hamur/ui-dom/tree'
import { useDirection } from '../internals/direction.svelte'
import {
  useFieldContext,
  useFieldsetContext,
  useFormContext,
  useIdScope,
  useLabelableContext,
} from '../internals/internals.svelte'
import { attachRootAfterParts } from '../internals/lateRoot.svelte'
import { useExit } from '../internals/options.svelte'
import { useInstance, useSelect } from '../internals/primitive.svelte'
import { NO_ITEMS, provideVirtualizerHost, useVirtualizerItem } from '../virtualizer/context.svelte'

type Props = Record<string | symbol, any>
type Hooked = { slot: () => Props; rest: () => Props }

const rowKey = Symbol('TreeItemRow')

interface RowContext {
  readonly row: TreeItemRow
}

/** What the Root's content after the element needs of its Field, and its validation input. */
export class TreeFieldView {
  input = $state.raw<HTMLInputElement | null>(null)
  constructor(
    readonly field: ReturnType<typeof useFieldContext>,
    private readonly getId: () => string,
  ) {}
  get id() {
    return this.getId()
  }
}

const fields = new WeakMap<AnyInstance, TreeFieldView>()
export const fieldOf = (instance: AnyInstance) => fields.get(instance)!

export const getItemKey = (row: { value: unknown }, index: number) =>
  getVirtualizerValueKey(row.value, index)

/** The instance of the enclosing Tree, or the error of a part outside a Root. */
export function requireRoot(): AnyInstance {
  const instance = useInstance('tree')
  if (!instance) {
    throw new Error(
      'Base UI: TreeRootContext is missing. Tree parts must be placed within <Tree.Root>.',
    )
  }
  return instance
}

/** The Root's `direction` option: the text direction of the provider above it. */
export function useTreeRootOptions(_uid: string) {
  const direction = useDirection()
  return () => ({ direction: direction.value })
}

/**
 * Shares the tree's Virtualizer registry with a `Virtualizer` among the Root's children: its
 * collection is the visible rows while one is active and `items` are given.
 */
export function useTreeHost(
  instance: AnyInstance,
  componentName: string,
  items: () => readonly unknown[] | undefined,
) {
  const api = instance.api as unknown as TreeApi
  const revision = useSelect(instance, (state: TreeView) => state.revision)
  const expanded = useSelect(instance, (state: TreeView) => state.expanded)
  const active = useSelect(instance, (state: TreeView) => state.hostActive)
  const state = $derived.by(() => {
    void [revision.value, expanded.value]
    return {
      collection: active.value && items() ? api.controller.getRows() : NO_ITEMS,
      groups: null,
      activeItem: null,
      columns: null,
    }
  })
  provideVirtualizerHost(
    createVirtualizerHost({
      componentName,
      itemAria: 'none',
      registry: api.virtualizer,
      getItemKey,
    }),
    () => state,
  )
}

/**
 * The Root is its Field's control: the link registers the value and follows each commit, the
 * form and the name check run with it. The Root attaches after the Items it holds, and takes its
 * keys after the delegated handlers of the parts inside it.
 */
export function useTreeRoot(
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
  const api = instance.api as unknown as TreeApi
  const link = new TreeFieldLink(instance)
  const value = useSelect(instance, (state: TreeView, own: TreeOptions) => treeValueOf(state, own))
  const revision = useSelect(instance, (state: TreeView) => state.revision)
  const id = $derived((restProps().id as string | undefined) ?? `base-ui-${uid}`)
  const input = $derived({
    id,
    field,
    form,
    labelable,
    scope: undefined,
    legendId: fieldset?.legendId,
  })
  const name = $derived(
    labelable.labelId ??
      fieldset?.legendId ??
      restProps()['aria-labelledby'] ??
      restProps()['aria-label'],
  )
  const view = new TreeFieldView(field, () => id)
  fields.set(instance, view)
  const check = new TreeNameCheck()
  onDestroy(() => check.dispose())
  useTreeHost(instance, 'Tree', () => options().items)
  attachRootAfterParts(instance)
  if (instance.host.env === 'server') link.write(untrack(() => input) as never)
  else {
    $effect.pre(() => link.write(input as never))
    $effect(() => {
      void [value.value, revision.value, options(), labelable.labelId, labelable.messageIds, name]
      void view.input
      untrack(() => {
        link.write(input as never)
        link.sync(input as never)
        api.controller.syncForm(view.input)
        check.check(name)
      })
    })
  }
  return restProps
}

/** A tree inside an Item of another tree is not in that Item. */
export const clearTreeRow = () => setContext<RowContext | undefined>(rowKey, undefined)

/** The enclosing Item's row, or `undefined` outside an Item. */
export const useParentRow = () => getContext<RowContext | undefined>(rowKey)

/**
 * An Item gives the parts inside it its row (its depth is its enclosing Item's plus one) and
 * reads its virtualizer row for the `index`; `valueOf` is the Item's value.
 */
export function useTreeItemRow(
  slotProps: () => Props,
  rest: () => Props,
  uid: string,
  valueOf: (props: Props) => unknown = (props) => props.value ?? null,
): Hooked {
  requireRoot()
  const virtual = useVirtualizerItem()
  const parent = useParentRow()
  const level = parent ? parent.row.level + 1 : 1
  const contentId = `base-ui-${uid}-content`
  const row = $derived<TreeItemRow>({
    key: uid,
    value: valueOf(slotProps()),
    level,
    active: slotProps().active ?? false,
    contentId,
  })
  setContext<RowContext>(rowKey, {
    get row() {
      return row
    },
  })
  return {
    slot: () => {
      const own = slotProps()
      return {
        ...own,
        key: uid,
        index: own.index ?? virtual?.current.index,
        parent: parent ? parent.row.value : null,
        level,
        contentId,
        virtual: virtual != null,
      }
    },
    rest,
  }
}

export const useTreeItem = (slotProps: () => Props, rest: () => Props, uid: string) =>
  useTreeItemRow(slotProps, rest, uid)

export function requireRow(): RowContext {
  const context = useParentRow()
  if (!context) {
    throw new Error(
      'Base UI: TreeItemContext is missing. Tree item parts must be placed within <Tree.Item>.',
    )
  }
  return context
}

/** A part inside an Item: keyed by its own id, with the Item's row. */
export function useTreeItemPart(slotProps: () => Props, rest: () => Props, uid: string): Hooked {
  requireRoot()
  const context = requireRow()
  return { slot: () => ({ ...slotProps(), key: uid, row: context.row }), rest }
}

/** The indicator stays mounted through its exit while its item stops being selected or checked. */
export function useTreeItemIndicator(
  slotProps: () => Props,
  rest: () => Props,
  uid: string,
): Hooked {
  const instance = requireRoot()
  const context = requireRow()
  const on = useSelect(instance, (state: TreeView, options: TreeOptions) =>
    isTreeRowOn(state, options, context.row),
  )
  return useExit(
    () => on.value,
    () => ({ ...slotProps(), key: uid, row: context.row }),
    rest,
  )
}

/** Whether the Item a part is placed in is expanded. */
export const useTreeItemExpanded = (instance: AnyInstance, row: () => TreeItemRow | undefined) =>
  useSelect(instance, (state: TreeView, options: TreeOptions) => {
    const current = row()
    return current ? getTreeRowInfo(state, options, current).expanded : false
  })
