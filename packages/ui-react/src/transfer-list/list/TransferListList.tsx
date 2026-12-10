'use client'
import * as React from 'react'
import type { TransferListListState as CoreTransferListListState } from '@hamur/ui-core'
import type { AnyInstance } from '@hamur/ui-core/primitive/index'
import { getListboxHiddenInputs } from '@hamur/ui-dom/listbox'
import {
  isTransferListListDisabled,
  isTransferListListReadOnly,
  transferListListPrimitive,
  transferListListTags,
  transferListShownOf,
} from '@hamur/ui-dom/transfer-list-primitive'
import type { TransferListListApi } from '@hamur/ui-dom/transfer-list-primitive'
import { createVirtualizerHost } from '@hamur/ui-dom/virtualizer-host'
import { visuallyHiddenInputPinned } from '@hamur/ui-utils/visuallyHidden'
import {
  createParts,
  instanceContext,
  memo,
  rootId,
  useRootInstance,
  useSelect,
} from '../../internals/primitive'
import type { RootCapability } from '../../internals/primitive'
import type { BaseUIComponentProps } from '../../internals/types'
import type { ListboxRoot, ListboxRootState } from '../../listbox/root/ListboxRoot'
import { VirtualizerHostProvider } from '../../virtualizer/VirtualizerHostContext'
import { useTransferListInstance } from '../root/TransferListRoot'
import { useTransferListSideContext } from '../side/TransferListSideContext'

const hostOf = memo((instance: AnyInstance) =>
  createVirtualizerHost({
    componentName: 'TransferList',
    itemAria: 'set',
    registry: (instance.api as unknown as TransferListListApi).virtualizer,
  }),
)

/**
 * Renders a function child once per shown item, shares the List's Virtualizer registry, and
 * renders the hidden input a Listbox renders after it.
 */
const transferListListRoot: RootCapability = (instance, _, props) => {
  const shown = useSelect(instance, transferListShownOf)
  const disabled = useSelect(instance, isTransferListListDisabled)
  const readOnly = useSelect(instance, isTransferListListReadOnly)
  const { children } = props
  const content =
    typeof children === 'function'
      ? shown.map((item, index) =>
          (children as (item: unknown, index: number) => React.ReactNode)(item, index),
        )
      : (children as React.ReactNode)
  const host = React.useMemo(
    () => ({ collection: shown, groups: null, activeItem: null, columns: null }),
    [shown],
  )
  const id = (props.id as string | undefined) ?? `base-ui-${rootId(instance)}`
  const hidden = getListboxHiddenInputs({
    value: [],
    multiple: true,
    name: undefined,
    id,
    required: false,
    itemToStringValue: undefined,
  })
  return {
    props: {
      ...props,
      children: (
        <VirtualizerHostProvider host={hostOf(instance)} state={host}>
          {content}
        </VirtualizerHostProvider>
      ),
    },
    after: (
      <input
        id={hidden.input.id}
        type="hidden"
        value={hidden.input.value}
        disabled={disabled}
        readOnly={readOnly}
        style={visuallyHiddenInputPinned}
        tabIndex={-1}
        aria-hidden
        suppressHydrationWarning
      />
    ),
  }
}

const transferListListParts = createParts(
  transferListListPrimitive,
  transferListListTags,
  transferListListRoot,
)
const Root = transferListListParts.Root as unknown as React.FC<Record<string, unknown>>
const InstanceContext = instanceContext(transferListListPrimitive)

/** The instance of the enclosing TransferList.List. */
export const useTransferListListInstance = () => useRootInstance(InstanceContext, 'TransferList')

/**
 * The listbox of one side: a multi-select Listbox of the side's items that the Filter keeps.
 * Renders a `<div>` element.
 *
 * Documentation: [Base UI Transfer List](https://base-ui.com/react/components/transfer-list)
 */
export function TransferListList<Item>(
  componentProps: TransferListList.Props<Item> & React.RefAttributes<HTMLDivElement>,
) {
  const instance = useTransferListInstance()
  const { side, listId, emptyId } = useTransferListSideContext('List')
  return (
    <Root
      {...(componentProps as object)}
      root={instance}
      side={side}
      listId={listId}
      emptyId={emptyId}
      hasSelectionChangeHandler={componentProps.onSelectionChange !== undefined}
    />
  )
}

interface TransferListListExtraState {
  side: CoreTransferListListState['side']
  empty: boolean
  filtered: boolean
  dropTarget: boolean
}

export interface TransferListListState extends ListboxRootState, TransferListListExtraState {}

export interface TransferListListProps<Item = any> extends Omit<
  BaseUIComponentProps<'div', TransferListListState>,
  'children'
> {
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
    | ((selection: Item[], eventDetails: TransferListList.ChangeEventDetails) => void)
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
   * `eventDetails.index`, which may not be mounted. Scroll it into view.
   */
  onItemHighlighted?: ListboxRoot.Props<Item, true>['onItemHighlighted']
  /**
   * The items, or a function called for each item of the side that the Filter keeps, in order.
   */
  children?: React.ReactNode | ((item: Item, index: number) => React.ReactNode)
}

export type TransferListListChangeEventDetails = ListboxRoot.ChangeEventDetails

export namespace TransferListList {
  export type State = TransferListListState
  export type Props<Item = any> = TransferListListProps<Item>
  export type ChangeEventDetails = TransferListListChangeEventDetails
}
