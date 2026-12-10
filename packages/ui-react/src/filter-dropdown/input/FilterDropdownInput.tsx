'use client'
import * as React from 'react'
import { useRefWithInit } from '@hamur/ui-utils/useRefWithInit'
import { useStableCallback } from '@hamur/ui-utils/useStableCallback'
import {
  FilterDropdownInputController,
  getFilterDropdownInputAttributes,
  isFilterInputHighlighted,
} from '@hamur/ui-dom/popups/filterDropdown'
import type { BaseUIComponentProps, HTMLProps } from '../../internals/types'
import { useRenderElement } from '../../internals/useRenderElement'
import { useBaseUiId } from '../../internals/useBaseUiId'
import {
  useFilterDropdownItemContext,
  useFilterDropdownRootContext,
  useFilterDropdownValueContext,
} from '../root/FilterDropdownRootContext'

/**
 * @internal
 */
export const FilterDropdownInput = React.forwardRef(function FilterDropdownInput(
  componentProps: FilterDropdownInputHostProps,
  forwardedRef: React.ForwardedRef<HTMLInputElement>,
) {
  const {
    render,
    className,
    style,
    id: idProp,
    disabled,
    activeItemId,
    navigationProps,
    ...elementProps
  } = componentProps

  // Browsers flag a form field with neither an id nor a name.
  const id = useBaseUiId(idProp)

  const context = useFilterDropdownRootContext()
  const { listRef } = useFilterDropdownItemContext()
  const value = useFilterDropdownValueContext()

  // IME text isn't committed until the composition ends, so filtering waits for it.
  const [composingValue, setComposingValue] = React.useState<string | null>(null)
  const getContext = useStableCallback(() => ({ ...context, listRef }))
  const controller = useRefWithInit(
    () => new FilterDropdownInputController(getContext, setComposingValue),
  ).current

  const state: FilterDropdownInputState = {
    highlighted: isFilterInputHighlighted(
      context.inputFocusVisible,
      context.keyboardModality,
      activeItemId,
    ),
  }

  return useRenderElement('input', componentProps, {
    state,
    ref: [forwardedRef, context.focusOwnerRef],
    props: [
      navigationProps,
      getFilterDropdownInputAttributes({
        id,
        disabled: context.disabled || !!disabled,
        activeItemId,
        listId: context.listId,
        value: composingValue ?? value,
      }) as HTMLProps,
      controller.props as HTMLProps,
      elementProps,
    ],
  })
})

export interface FilterDropdownInputState {
  /**
   * Whether the input shows its focus ring.
   * Cleared when keyboard navigation highlights an item.
   */
  highlighted: boolean
}

export interface FilterDropdownInputProps extends BaseUIComponentProps<
  'input',
  FilterDropdownInputState
> {}

interface FilterDropdownInputHostProps extends FilterDropdownInputProps {
  /**
   * The id of the item the host highlights, which the input points at while it holds focus.
   */
  activeItemId?: string | undefined
  /**
   * The host's list navigation props. The host routes key presses itself, so these exclude a
   * key handler.
   */
  navigationProps?: HTMLProps | undefined
}

export namespace FilterDropdownInput {
  export type Props = FilterDropdownInputProps
  export type State = FilterDropdownInputState
}
