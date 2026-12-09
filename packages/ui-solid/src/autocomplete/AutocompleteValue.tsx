import { createMemo } from 'solid-js'
import type { JSX } from '@solidjs/web'
import { useComboboxInstance } from '../combobox/store'
import { useSelect } from '../internals/primitive'

export interface AutocompleteValueState {}

export interface AutocompleteValueProps {
  /** Accepts a function that returns JSX to format the input value. */
  children?: JSX.Element | ((value: string) => JSX.Element)
}

const valueOf = (state: { inputText: string }) => state.inputText

/**
 * The current input value of the autocomplete.
 * Doesn't render its own HTML element.
 *
 * Documentation: [Base UI Autocomplete](https://base-ui.com/react/components/autocomplete)
 */
export function AutocompleteValue(props: AutocompleteValueProps): JSX.Element {
  const value = useSelect(useComboboxInstance(), valueOf)
  // Read once: a JSX children getter creates its nodes on every read.
  const children = createMemo(() => props.children)
  return createMemo((): JSX.Element => {
    const child = children()
    if (typeof child === 'function')
      return (child as (value: string) => JSX.Element)(String(value()))
    return child ?? value()
  }) as unknown as JSX.Element
}
