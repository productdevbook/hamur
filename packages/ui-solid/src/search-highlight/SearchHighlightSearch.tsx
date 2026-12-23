import { createComponent, merge } from 'solid-js'
import type { JSX } from '@solidjs/web'
import { getBoundOptions } from '@hamur/ui-dom/bound-root'
import { searchHighlightPrimitive, searchHighlightSearch } from '@hamur/ui-dom/search-highlight'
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
  return createComponent(
    SearchFieldRoot,
    merge(props, {
      get value() {
        return query()
      },
      defaultValue: bound.defaultValue,
      onValueChange: bound.onValueChange,
      onSearch: bound.onSearch,
    }) as SearchFieldRootProps,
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
