'use client'
import * as React from 'react'
import { hasComboboxValue } from '@hamur/ui-core'
import { comboboxKind } from '@hamur/ui-dom/combobox-primitive'
import type { ComboboxRuntime } from '@hamur/ui-dom/popups/comboboxRuntime'
import { useSelect } from '../../internals/primitive'
import {
  hasNullItemLabel,
  resolveMultipleLabels,
  resolveSelectedLabel,
} from '../../internals/resolveValueLabel'
import { useComboboxInstance } from '../root/useComboboxInstance'

const valueOf = (state: any, options: any) => comboboxKind.selected(state, options)

/**
 * The current value of the combobox.
 * Doesn't render its own HTML element.
 *
 * Documentation: [Base UI Combobox](https://base-ui.com/react/components/combobox)
 */
export function ComboboxValue(props: ComboboxValue.Props): React.ReactElement {
  const { children: given, placeholder } = props
  const instance = useComboboxInstance()
  const value = useSelect(instance, valueOf)
  const { items, multiple } = instance.options as Record<string, any>
  const { itemToStringLabel } = (instance.api as unknown as ComboboxRuntime).derived()
  const filled = hasComboboxValue(value, multiple ? 'multiple' : 'single')
  let children: React.ReactNode
  if (typeof given === 'function') children = given(value)
  else if (given != null) children = given
  else if (!filled && placeholder != null && !hasNullItemLabel(items)) children = placeholder
  else if (multiple && Array.isArray(value)) {
    children = resolveMultipleLabels(value, items, itemToStringLabel)
  } else children = resolveSelectedLabel(value, items, itemToStringLabel)
  return <React.Fragment>{children}</React.Fragment>
}

export interface ComboboxValueState {}

export interface ComboboxValueProps {
  /**
   * Accepts a function that returns a `ReactNode` to format the selected value.
   * Treat the value as read-only: in `multiple` mode it may be a shared frozen array
   * when nothing is selected.
   */
  children?: React.ReactNode | ((selectedValue: any) => React.ReactNode)
  /**
   * The placeholder value to display when no value is selected.
   * This is overridden by `children` if specified, or by a null item's label in `items`.
   */
  placeholder?: React.ReactNode
}

export namespace ComboboxValue {
  export type State = ComboboxValueState
  export type Props = ComboboxValueProps
}
