'use client'
import * as React from 'react'
import { useSelect } from '../../internals/primitive'
import { useComboboxInstance } from '../../combobox/root/useComboboxInstance'

const valueOf = (state: { inputText: string }) => state.inputText

/**
 * The current value of the autocomplete.
 * Doesn't render its own HTML element.
 *
 * Documentation: [Base UI Autocomplete](https://base-ui.com/react/components/autocomplete)
 */
export function AutocompleteValue(props: AutocompleteValue.Props): React.ReactElement {
  const value = useSelect(useComboboxInstance(), valueOf)
  const { children } = props
  return (
    <React.Fragment>
      {typeof children === 'function' ? children(String(value)) : (children ?? value)}
    </React.Fragment>
  )
}

export interface AutocompleteValueState {}

export interface AutocompleteValueProps {
  children?: React.ReactNode | ((value: string) => React.ReactNode)
}

export namespace AutocompleteValue {
  export type State = AutocompleteValueState
  export type Props = AutocompleteValueProps
}
