import { ElementRef, InjectionToken, computed, effect, inject, untracked } from '@angular/core'
import type { Provider, Signal } from '@angular/core'
import { getGridListRowInfo, gridListPrimitive } from '@hamur/ui-dom/grid-list'
import type { GridListApi, GridListRow } from '@hamur/ui-dom/grid-list'
import { createVirtualizerHost } from '@hamur/ui-dom/virtualizer-host'
import type { VirtualizerHost } from '@hamur/ui-dom/virtualizer-host'
import { injectDirection } from '../internals/direction'
import { newKey } from '../internals/ids'
import { injectModel } from '../internals/instanceModel'
import { injectOptimistic } from '../internals/optimistic'
import { injectRoot, instanceOf, tokenOf } from '../internals/primitive'
import type { PartHooks } from '../internals/primitive'
import { injectSlotElement } from '../internals/slotElement'
import { injectNaming } from '../internals/tagParts'
import { useTransitionStatus } from '../internals/transition'
import { injectVirtualizerItem, provideVirtualizerHost } from '../internals/virtualizerHost'
import { placeAfter } from '../tree/hiddenInputs'

interface Owner {
  [member: string]: any
}

/** What a row shares with the parts inside it. */
export interface GridListItemContext {
  row: Signal<GridListRow>
}

/** What a Group shares with its label. */
export interface GridListGroupContext {
  key: string
}

export const GRID_LIST_ITEM = new InjectionToken<GridListItemContext>('BaseUiGridListItem')
export const GRID_LIST_GROUP = new InjectionToken<GridListGroupContext>('BaseUiGridListGroup')

const sameRow = (a: GridListRow, b: GridListRow) =>
  a.key === b.key &&
  Object.is(a.value, b.value) &&
  a.disabled === b.disabled &&
  a.selectable === b.selectable

/** The Virtualizer host a `Virtualizer` among the list's children registers with. */
export const provideGridListVirtualizerHost: Provider[] = provideVirtualizerHost(() => {
  const root = inject(tokenOf(gridListPrimitive))
  let host: VirtualizerHost | undefined
  return {
    // The instance is made from the inputs, which are bound after the rows are created.
    get host() {
      return (host ??= createVirtualizerHost({
        componentName: 'GridList',
        itemAria: 'none',
        registry: (instanceOf(root).api as unknown as GridListApi).virtualizer,
      }))
    },
    state: computed(() => {
      const { items, layout, columns } = (root.options?.() ?? {}) as {
        items?: readonly unknown[]
        layout?: string
        columns?: number
      }
      return {
        collection: (items ?? []) as never,
        groups: null,
        activeItem: null,
        columns: layout === 'grid' ? (columns ?? null) : null,
      }
    }),
  }
})

/**
 * The Root's side the primitive leaves to the renderer: the direction, the callbacks that are
 * inputs, the status region as its next sibling and the names the development check reads. It
 * binds after the rows inside it.
 */
export function injectGridListRoot(owner: Owner): PartHooks {
  const root = injectRoot(gridListPrimitive)
  const host = inject<ElementRef<HTMLElement>>(ElementRef).nativeElement
  const direction = injectDirection()
  const optimistic = injectOptimistic(root, owner, 'value')
  const naming = injectNaming(host)
  const status = injectSlotElement(root, 'status', 'div')
  effect(() => untracked(() => placeAfter(host, status.element)))
  return {
    root,
    late: true,
    options: () => ({
      ...optimistic(),
      direction: direction(),
      isItemEqualToValue: owner.isItemEqualToValue(),
      itemToStringLabel: owner.itemToStringLabel(),
      isItemDisabled: owner.isItemDisabled(),
      canMove: owner.canMove(),
      onHighlightChange: (next: unknown) => owner.highlightChange.emit(next),
      onItemMove: (move: unknown, details: unknown) => owner.itemMove.emit({ move, details }),
    }),
    props: naming,
  }
}

/** The list's engine, made from the options when first read. */
export function injectGridListController() {
  const root = inject(tokenOf(gridListPrimitive))
  return () => (instanceOf(root).api as unknown as GridListApi).controller
}

/** The row: its value, label and flags for the parts inside it, and the position the Virtualizer gives it. */
export const provideGridListItem: Provider = {
  provide: GRID_LIST_ITEM,
  useFactory: () => ({}) as GridListItemContext,
}

export function injectGridListItem(owner: Owner): PartHooks {
  const root = injectRoot(gridListPrimitive)
  const virtualRow = injectVirtualizerItem()
  const key = newKey()
  Object.assign(inject(GRID_LIST_ITEM), {
    row: computed(
      () => ({
        key,
        value: owner.value(),
        disabled: Boolean(owner.disabled()),
        selectable: Boolean(owner.selectable()),
      }),
      { equal: sameRow },
    ),
  } satisfies GridListItemContext)
  return {
    root,
    early: true,
    props: () => ({ key, index: owner.index() ?? virtualRow?.().index }),
  }
}

export function injectGridListItemContext() {
  const context = inject(GRID_LIST_ITEM, { optional: true })
  if (context === null) {
    throw new Error(
      'Base UI: GridListItemContext is missing. GridList item parts must be placed within <GridList.Item>.',
    )
  }
  return context
}

/** A part placed in a row: its own key and the row. */
export function injectGridListItemPart(_owner?: object): PartHooks {
  const root = injectRoot(gridListPrimitive)
  const item = injectGridListItemContext()
  const key = newKey()
  return { root, props: () => ({ key, row: item.row() }) }
}

/** The indicator keeps its element until its exit animation ends. */
export function injectGridListItemIndicator(owner: Owner): PartHooks {
  const root = injectRoot(gridListPrimitive)
  const item = injectGridListItemContext()
  const host = inject<ElementRef<HTMLElement>>(ElementRef).nativeElement
  const key = newKey()
  const selected = injectModel(
    root,
    (state, options) => getGridListRowInfo(state, options, item.row()).selected,
  )
  const { mounted, transitionStatus } = useTransitionStatus(
    () => selected().value,
    () => host,
  )
  return {
    root,
    props: () => ({
      key,
      row: item.row(),
      keepMounted: Boolean(owner.keepMounted()) || mounted(),
      transitionStatus: transitionStatus(),
    }),
  }
}

export const provideGridListGroup: Provider = {
  provide: GRID_LIST_GROUP,
  useFactory: () => ({ key: newKey() }) satisfies GridListGroupContext,
}

export function injectGridListGroup(_owner?: object): PartHooks {
  const root = injectRoot(gridListPrimitive)
  const { key } = inject(GRID_LIST_GROUP)
  return { root, props: () => ({ key }) }
}

export function injectGridListGroupLabel(_owner?: object): PartHooks {
  const root = injectRoot(gridListPrimitive)
  const group = inject(GRID_LIST_GROUP, { optional: true })
  if (group === null) {
    throw new Error(
      'Base UI: GridListGroupContext is missing. GridListGroup parts must be placed within <GridList.Group>.',
    )
  }
  const key = newKey()
  return { root, props: () => ({ key, group: group.key }) }
}
