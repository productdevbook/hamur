import { getContext, setContext } from 'svelte'
import type { AnyInstance } from '@hamur/ui-core/primitive/index'
import { createVirtualizerHost } from '@hamur/ui-dom'
import { getGridListRowInfo } from '@hamur/ui-dom/grid-list'
import type { GridListApi, GridListRow } from '@hamur/ui-dom/grid-list'
import { useDirection } from '../internals/direction.svelte'
import { attachRootAfterParts } from '../internals/lateRoot.svelte'
import { useExit } from '../internals/options.svelte'
import { useInstance, useSelect } from '../internals/primitive.svelte'
import { NO_ITEMS, provideVirtualizerHost, useVirtualizerItem } from '../virtualizer/context.svelte'

type Props = Record<string | symbol, any>
type Hooked = { slot: () => Props; rest: () => Props }

const rowKey = Symbol('GridListRow')

function requireRoot(): AnyInstance {
  const instance = useInstance('grid-list')
  if (!instance) {
    throw new Error(
      'Base UI: GridListRootContext is missing. GridList parts must be placed within <GridList.Root>.',
    )
  }
  return instance
}
const groupKey = Symbol('GridListGroup')

interface RowContext {
  readonly row: GridListRow
}

/** The Root's `direction` option: the text direction of the provider above it. */
export function useGridListRootOptions(_uid: string) {
  const direction = useDirection()
  return () => ({ direction: direction.value })
}

/**
 * The Root shares its Virtualizer registry with a `Virtualizer` among its children, and attaches
 * after the rows it holds, which register with its controller on their own.
 */
export function useGridListRoot(
  instance: AnyInstance,
  _uid: string,
  options: () => Props,
  restProps: () => Props,
) {
  const api = instance.api as unknown as GridListApi
  const state = $derived({
    collection: options().items ?? NO_ITEMS,
    groups: null,
    activeItem: null,
    columns: options().layout === 'grid' ? (options().columns ?? null) : null,
  })
  provideVirtualizerHost(
    createVirtualizerHost({
      componentName: 'GridList',
      itemAria: 'none',
      registry: api.virtualizer,
    }),
    () => state,
  )
  attachRootAfterParts(instance)
  return restProps
}

/** An Item gives the parts inside it its row, and reads its virtualizer row for the `index`. */
export function useGridListItem(slotProps: () => Props, rest: () => Props, uid: string): Hooked {
  requireRoot()
  const virtual = useVirtualizerItem()
  const row = $derived<GridListRow>({
    key: uid,
    value: slotProps().value,
    disabled: slotProps().disabled ?? false,
    selectable: slotProps().selectable ?? true,
  })
  setContext<RowContext>(rowKey, {
    get row() {
      return row
    },
  })
  return {
    slot: () => {
      const own = slotProps()
      return { ...own, key: uid, index: own.index ?? virtual?.current.index }
    },
    rest,
  }
}

function useRow(): RowContext {
  const context = getContext<RowContext | undefined>(rowKey)
  if (!context) {
    throw new Error(
      'Base UI: GridListItemContext is missing. GridList item parts must be placed within <GridList.Item>.',
    )
  }
  return context
}

/** A part inside an Item: keyed by its own id, with the Item's row. */
export function useGridListItemPart(
  slotProps: () => Props,
  rest: () => Props,
  uid: string,
): Hooked {
  requireRoot()
  const context = useRow()
  return { slot: () => ({ ...slotProps(), key: uid, row: context.row }), rest }
}

/** The indicator stays mounted through its exit while its row stops being selected. */
export function useGridListItemIndicator(
  slotProps: () => Props,
  rest: () => Props,
  uid: string,
): Hooked {
  const instance = requireRoot()
  const context = useRow()
  const selected = useSelect(
    instance,
    (state, options) => getGridListRowInfo(state, options, context.row).selected,
  )
  return useExit(
    () => selected.value,
    () => ({ ...slotProps(), key: uid, row: context.row }),
    rest,
  )
}

/** A Group shares its key with its GroupLabel. */
export function useGridListGroup(slotProps: () => Props, rest: () => Props, uid: string): Hooked {
  requireRoot()
  setContext(groupKey, uid)
  return { slot: () => ({ ...slotProps(), key: uid }), rest }
}

export function useGridListGroupLabel(
  slotProps: () => Props,
  rest: () => Props,
  uid: string,
): Hooked {
  requireRoot()
  const group = getContext<string | undefined>(groupKey)
  if (group === undefined) {
    throw new Error(
      'Base UI: GridListGroupContext is missing. GridListGroup parts must be placed within <GridList.Group>.',
    )
  }
  return { slot: () => ({ ...slotProps(), key: uid, group }), rest }
}
