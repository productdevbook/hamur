'use client'
import * as React from 'react'
import { getBoundOptions } from '@hamur/ui-dom/bound-root'
import { createFieldBoundary } from '@hamur/ui-dom/field-boundary'
import { searchHighlightPrimitive, searchHighlightSearch } from '@hamur/ui-dom/search-highlight'
import { FieldsetRootContext } from '../../fieldset/root/FieldsetRootContext'
import { FieldRootContext } from '../../internals/field-root-context/FieldRootContext'
import { FormContext } from '../../internals/form-context/FormContext'
import { LabelableContext } from '../../internals/labelable-provider/LabelableContext'
import { instanceContext, useRootInstance, useSelect } from '../../internals/primitive'
import { SearchFieldRoot } from '../../search-field/root/SearchFieldRoot'
import type {
  SearchFieldRootProps,
  SearchFieldRootState,
} from '../../search-field/root/SearchFieldRoot'

const selectQuery = (state: { query: string }) => state.query

/** The search is no field of a form: it takes nothing of a Field, Form or Fieldset around it. */
function Boundary(props: { children?: React.ReactNode }) {
  const [boundary] = React.useState(() => createFieldBoundary())
  return (
    <FieldsetRootContext.Provider value={boundary.fieldsetDisabled}>
      <FormContext.Provider value={boundary.form as unknown as FormContext}>
        <LabelableContext.Provider value={boundary.labelable as unknown as LabelableContext}>
          <FieldRootContext.Provider value={boundary.field as unknown as FieldRootContext}>
            {props.children}
          </FieldRootContext.Provider>
        </LabelableContext.Provider>
      </FormContext.Provider>
    </FieldsetRootContext.Provider>
  )
}

/**
 * A Search Field whose value is the query: put its Input, Icon and Clear inside. Enter goes to the
 * next match and Shift+Enter to the previous one.
 * Renders a `<div>` element.
 */
export const SearchHighlightSearch = function SearchHighlightSearch(
  props: SearchHighlightSearch.Props,
) {
  const instance = useRootInstance(instanceContext(searchHighlightPrimitive), 'SearchHighlight')
  useSelect(instance, selectQuery)
  return (
    <Boundary>
      <SearchFieldRoot
        {...(props as SearchFieldRootProps)}
        {...(getBoundOptions(instance, searchHighlightSearch) as SearchFieldRootProps)}
      />
    </Boundary>
  )
} as unknown as React.ForwardRefExoticComponent<
  Omit<SearchHighlightSearch.Props, 'ref'> & React.RefAttributes<HTMLDivElement>
>

export interface SearchHighlightSearchState extends SearchFieldRootState {}

export interface SearchHighlightSearchProps extends Omit<
  SearchFieldRootProps,
  'value' | 'defaultValue' | 'onValueChange' | 'onSearch'
> {}

export namespace SearchHighlightSearch {
  export type State = SearchHighlightSearchState
  export type Props = SearchHighlightSearchProps
}
