import { createComponent, merge } from 'solid-js'
import type { JSX } from '@solidjs/web'
import { getBoundOptions } from '@hamur/ui-dom/bound-root'
import { searchHighlightPrimitive, searchHighlightSearch } from '@hamur/ui-dom/search-highlight'
import { FieldsetRootContext } from '../fieldset/context'
import { FieldRootContext, FormRootContext, LabelableRootContext } from '../internals/field'
import { useRootInstance, useSelect } from '../internals/primitive'
import { SearchFieldRoot } from '../search-field/SearchFieldRoot'
import type { SearchFieldRootProps, SearchFieldRootState } from '../search-field/SearchFieldRoot'

const selectQuery = (state: { query: string }) => state.query

/**
 * A Search Field whose value is the query: put its Input, Icon and Clear inside. Enter goes to the
 * next match and Shift+Enter to the previous one.
 * Renders a `<div>` element.
 */
export function SearchHighlightSearch(props: SearchHighlightSearchProps): JSX.Element {
  const instance = useRootInstance(searchHighlightPrimitive, 'SearchHighlight')
  const query = useSelect(instance, selectQuery)
  const bound = getBoundOptions(instance, searchHighlightSearch)
  const merged = merge(props, {
    get value() {
      return query()
    },
    defaultValue: bound.defaultValue,
    onValueChange: bound.onValueChange,
    onSearch: bound.onSearch,
  }) as SearchFieldRootProps
  // The search is no field of a form: it takes nothing of a Field, Form or Fieldset around it.
  return (
    <FieldsetRootContext value={null as never}>
      <FormRootContext value={null}>
        <LabelableRootContext value={null}>
          <FieldRootContext value={null}>
            {createComponent(SearchFieldRoot, merged)}
          </FieldRootContext>
        </LabelableRootContext>
      </FormRootContext>
    </FieldsetRootContext>
  )
}

export interface SearchHighlightSearchState extends SearchFieldRootState {}

export interface SearchHighlightSearchProps extends Omit<
  SearchFieldRootProps,
  'value' | 'defaultValue' | 'onValueChange' | 'onSearch'
> {}

export namespace SearchHighlightSearch {
  export type State = SearchHighlightSearchState
  export type Props = SearchHighlightSearchProps
}
