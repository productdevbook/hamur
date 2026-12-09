'use client'
import type * as React from 'react'
import {
  searchFieldInputPrimitive,
  searchFieldInputTags,
  searchFieldPrimitive,
} from '@hamur/ui-dom/search-field'
import type { SearchFieldInputType } from '@hamur/ui-core'
import { createParts, instanceContext, useRootInstance } from '../../internals/primitive'
import { formControl } from '../../internals/primitive-form'
import type { BaseUIComponentProps } from '../../internals/types'
import { NOOP } from '../../internals/noop'
import type { FieldControlState } from '../../field'

const InputRoot = createParts(searchFieldInputPrimitive, searchFieldInputTags, formControl)
  .Root as React.FC<any>
const RootContext = instanceContext(searchFieldPrimitive)

/**
 * The search input, a native input that works with [Field](https://base-ui.com/react/components/field)
 * as `Input` does. Its value is the Root's.
 * Renders an `<input>` element.
 *
 * Documentation: [Base UI Search Field](https://base-ui.com/react/components/search-field)
 */
export const SearchFieldInput = function SearchFieldInput(props: SearchFieldInput.Props) {
  // The value, disabled and read-only come from the Root and the Field.
  const { value, defaultValue, onValueChange, disabled, readOnly, ...rest } =
    props as SearchFieldInput.Props & Record<string, unknown>
  return (
    <InputRoot
      {...rest}
      onChange={rest.onChange ?? NOOP}
      root={useRootInstance(RootContext, 'SearchField')}
    />
  )
} as unknown as React.ForwardRefExoticComponent<
  Omit<SearchFieldInput.Props, 'ref'> & React.RefAttributes<HTMLInputElement>
>

export interface SearchFieldInputState extends FieldControlState {
  /**
   * Whether the user should be unable to change the value.
   */
  readOnly: boolean
  /**
   * Whether the application is loading results.
   */
  loading: boolean
}

export interface SearchFieldInputProps extends Omit<
  BaseUIComponentProps<'input', SearchFieldInputState>,
  | 'type'
  | 'value'
  | 'defaultValue'
  | 'disabled'
  | 'readOnly'
  | 'inputMode'
  | 'enterKeyHint'
  | 'autoComplete'
  | 'autoCapitalize'
  | 'autoCorrect'
  | 'spellCheck'
> {
  /**
   * The input's type. `'text'` gets `role="searchbox"`; `'search'` has that role natively and
   * draws the browser's own clear control unless CSS hides it.
   * @default 'text'
   */
  type?: SearchFieldInputType | undefined
  /**
   * The virtual keyboard to show.
   * @default 'search'
   */
  inputMode?: React.ComponentProps<'input'>['inputMode'] | undefined
  /**
   * The label of the virtual keyboard's Enter key. Use `'done'` for a field that only filters.
   * @default 'search'
   */
  enterKeyHint?: React.ComponentProps<'input'>['enterKeyHint'] | undefined
  /**
   * The `autocomplete` token list. Use `'on'` to restore the browser's history of searches.
   * @default 'off'
   */
  autoComplete?: string | undefined
  /**
   * The `autocapitalize` hint for virtual keyboards.
   * @default 'off'
   */
  autoCapitalize?: string | undefined
  /**
   * The `autocorrect` hint for virtual keyboards.
   * @default 'off'
   */
  autoCorrect?: string | undefined
  /**
   * Whether the browser checks the spelling of the value.
   * @default false
   */
  spellCheck?: React.ComponentProps<'input'>['spellCheck'] | undefined
  /**
   * The name under which the form submits the text direction of the value.
   */
  dirName?: string | undefined
}

export namespace SearchFieldInput {
  export type Props = SearchFieldInputProps
  export type State = SearchFieldInputState
}
