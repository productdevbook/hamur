'use client'
import * as React from 'react'
import { usePart, useSelect } from '../../internals/primitive'
import type { BaseUIComponentProps } from '../../internals/types'
import {
  hasNullItemLabel,
  resolveMultipleLabels,
  resolveSelectedLabel,
} from '../../internals/resolveValueLabel'
import { useSelectInstance } from '../root/useSelectInstance'
import { selectValueOf } from '@hamur/ui-dom/select'
import { hasSelectedValue } from '@hamur/ui-core'

const valueOf = (state: any, options: any) => selectValueOf(state, options)

/**
 * A text label of the currently selected item.
 * Renders a `<span>` element.
 *
 * Documentation: [Base UI Select](https://base-ui.com/react/components/select)
 */
export function SelectValue(props: SelectValue.Props & React.RefAttributes<HTMLSpanElement>) {
  const instance = useSelectInstance()
  const value = useSelect(instance, valueOf)
  const { items, itemToStringLabel, itemToStringValue, multiple } = instance.options as any
  const { children: given, placeholder, ...rest } = props
  const filled = hasSelectedValue(value, multiple ? 'multiple' : 'single', itemToStringValue)
  const checkNull = !filled && placeholder != null && given == null
  let children: React.ReactNode
  if (typeof given === 'function') children = given(value)
  else if (given != null) children = given
  else if (checkNull && !hasNullItemLabel(items)) children = placeholder
  else if (Array.isArray(value)) children = resolveMultipleLabels(value, items, itemToStringLabel)
  else children = resolveSelectedLabel(value, items, itemToStringLabel)
  return usePart(instance, 'value', { ...rest, children }, 'span')
}

export interface SelectValueState {
  /**
   * The value of the currently selected item.
   */
  value: any
  /**
   * Whether the placeholder is being displayed.
   */
  placeholder: boolean
  /**
   * Whether a `valueChangeAction` run is pending or waiting.
   */
  pending: boolean
  /**
   * The reason the last `valueChangeAction` run failed, until the next change starts.
   */
  actionError: unknown
}

export interface SelectValueProps extends Omit<
  BaseUIComponentProps<'span', SelectValueState>,
  'children'
> {
  /**
   * Accepts a function that returns a `ReactNode` to format the selected value.
   * Treat the value as read-only: in `multiple` mode it may be a shared frozen array
   * when nothing is selected.
   * @example
   * ```tsx
   * <Select.Value>
   *   {(value: string | null) => value ? labels[value] : 'No value'}
   * </Select.Value>
   * ```
   */
  children?: React.ReactNode | ((value: any) => React.ReactNode)
  /**
   * The placeholder value to display when no value is selected.
   * This is overridden by `children` if specified, or by a null item's label in `items`.
   */
  placeholder?: React.ReactNode
}

export namespace SelectValue {
  export type State = SelectValueState
  export type Props = SelectValueProps
}
