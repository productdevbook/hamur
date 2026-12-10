import { createComponent, createMemo, For, merge, omit, untrack } from 'solid-js'
import type { JSX } from '@solidjs/web'
import { visuallyHiddenInputPinned } from '@hamur/ui-utils/visuallyHidden'
import { styleToString } from '@hamur/ui-core'
import type { TransferListSide } from '@hamur/ui-core'
import { createVirtualizerHost } from '@hamur/ui-dom'
import type { ListboxHighlightDetails } from '@hamur/ui-dom'
import { getListboxHiddenInputs } from '@hamur/ui-dom/listbox'
import {
  isTransferListListDisabled,
  isTransferListListReadOnly,
  transferListListPrimitive,
  transferListListTags,
  transferListShownOf,
} from '@hamur/ui-dom/transfer-list-primitive'
import type { TransferListListApi } from '@hamur/ui-dom/transfer-list-primitive'
import type { PartProps } from '../internals/Element'
import { useBaseUiId } from '../internals/ids'
import { createParts, useSelect } from '../internals/primitive'
import type { RootCapability } from '../internals/primitive'
import type { ListboxRootChangeEventDetails, ListboxRootState } from '../listbox/ListboxRoot'
import { VirtualizerHostProvider } from '../virtualizer/context'
import {
  TransferListItemIndexContextProvider,
  useTransferListInstance,
  useTransferListSideContext,
} from './context'

/**
 * Renders a function child once per shown item, shares the List's Virtualizer registry, and
 * renders the hidden input a Listbox renders after it.
 */
const transferListListRoot: RootCapability = (instance, _, props) => {
  const shown = useSelect(instance, transferListShownOf)
  const disabled = useSelect(instance, isTransferListListDisabled)
  const readOnly = useSelect(instance, isTransferListListReadOnly)
  const id = useBaseUiId(() => props.id)
  const host = createVirtualizerHost({
    componentName: 'TransferList',
    itemAria: 'set',
    registry: (instance.api as unknown as TransferListListApi).virtualizer,
  })
  const state = createMemo(() => ({
    collection: shown(),
    groups: null,
    activeItem: null,
    columns: null,
  }))
  const children = createMemo(() => props.children)
  const content = () => {
    const child = children()
    if (typeof child === 'function' && child.length > 0) {
      const render = child as (item: unknown, index: number) => JSX.Element
      return (
        <For each={shown()}>
          {(item, index) => {
            const initial = untrack(index)
            return (
              <TransferListItemIndexContextProvider value={{ initial, index }}>
                {untrack(() => render(item, initial))}
              </TransferListItemIndexContextProvider>
            )
          }}
        </For>
      )
    }
    return child as JSX.Element
  }
  return {
    props: merge(omit(props, 'children'), {
      get children() {
        return createComponent(VirtualizerHostProvider, {
          host,
          state,
          get children() {
            return content()
          },
        })
      },
    }),
    after: () => {
      const hidden = getListboxHiddenInputs({
        value: [],
        multiple: true,
        name: undefined,
        id: id(),
        required: false,
        itemToStringValue: undefined,
      })
      return (
        <input
          id={hidden.input.id}
          type="hidden"
          value={hidden.input.value}
          disabled={disabled()}
          readonly={readOnly()}
          style={styleToString(visuallyHiddenInputPinned as Record<string, unknown>)}
          tabindex={-1}
          aria-hidden="true"
        />
      )
    },
  }
}

const listParts = createParts(transferListListPrimitive, transferListListTags, transferListListRoot)

/**
 * The listbox of one side: a multi-select Listbox of the side's items that the Filter keeps.
 * Renders a `<div>` element.
 *
 * Documentation: [Base UI Transfer List](https://base-ui.com/react/components/transfer-list)
 */
export function TransferListList<Item = any>(props: TransferListListProps<Item>): JSX.Element {
  const root = useTransferListInstance()
  const side = useTransferListSideContext('List')
  return createComponent(
    listParts.Root,
    merge(props, {
      root,
      side: side.side,
      get listId() {
        return side.listId
      },
      get emptyId() {
        return side.emptyId
      },
      get hasSelectionChangeHandler() {
        return props.onSelectionChange !== undefined
      },
    }) as never,
  )
}

export interface TransferListListState extends ListboxRootState {
  /**
   * The side of the List.
   */
  side: TransferListSide
  /**
   * Whether the List shows no item.
   */
  empty: boolean
  /**
   * Whether the side's Filter has a query.
   */
  filtered: boolean
  /**
   * Whether dragged items are over the List's free area.
   */
  dropTarget: boolean
}

export type TransferListListChangeEventDetails = ListboxRootChangeEventDetails

export interface TransferListListProps<Item = any>
  extends
    Omit<PartProps<TransferListListState>, 'children'>,
    Omit<
      JSX.HTMLAttributes<HTMLDivElement>,
      'onChange' | 'class' | 'style' | 'ref' | 'children' | 'id' | 'onSelectionChange'
    > {
  id?: string | undefined
  /**
   * The selected items of this List. Use when controlled.
   */
  selection?: readonly Item[] | undefined
  /**
   * The selected items when the component is initially rendered, and what a form reset brings
   * back. Use when uncontrolled.
   */
  defaultSelection?: readonly Item[] | undefined
  /**
   * Event handler called when the selection of this List changes.
   */
  onSelectionChange?:
    | ((selection: Item[], eventDetails: TransferListListChangeEventDetails) => void)
    | undefined
  /**
   * The orientation of the List. Arrow keys follow it.
   * @default 'vertical'
   */
  orientation?: 'vertical' | 'horizontal' | undefined
  /**
   * Whether to loop keyboard focus back to the first item when the end of the List is reached
   * while using the arrow keys.
   * @default true
   */
  loopFocus?: boolean | undefined
  /**
   * Whether the items are rendered by an external virtualizer, so only some of the side's items
   * are mounted. Give each `TransferList.Item` its `index`.
   * @default false
   */
  virtualized?: boolean | undefined
  /**
   * The value of the highlighted item (the one that holds focus).
   */
  highlightedValue?: Item | null | undefined
  /**
   * Event handler called when the highlighted item changes. `null` when focus leaves the List.
   */
  onHighlightChange?: ((item: Item | null) => void) | undefined
  /**
   * Virtualized only: called when keyboard navigation is about to move focus to the item at
   * `details.index`, which may not be mounted. Scroll it into view.
   */
  onItemHighlighted?: ((item: Item, details: ListboxHighlightDetails) => void) | undefined
  /**
   * The items, or a function called for each item of the side that the Filter keeps, in order.
   */
  children?: JSX.Element | ((item: Item, index: number) => JSX.Element)
}

export namespace TransferListList {
  export type State = TransferListListState
  export type Props<Item = any> = TransferListListProps<Item>
  export type ChangeEventDetails = TransferListListChangeEventDetails
}
