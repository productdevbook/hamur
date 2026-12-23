'use client'
import type * as React from 'react'
import { getBoundOptions } from '@hamur/ui-dom/bound-root'
import { searchHighlightPrimitive, searchHighlightSearch } from '@hamur/ui-dom/search-highlight'
import { instanceContext, useRootInstance, useSelect } from '../../internals/primitive'
import { SearchFieldRoot } from '../../search-field/root/SearchFieldRoot'
import type {
  SearchFieldRootProps,
  SearchFieldRootState,
} from '../../search-field/root/SearchFieldRoot'

const selectQuery = (state: { query: string }) => state.query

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
    <SearchFieldRoot
      {...(props as SearchFieldRootProps)}
      {...(getBoundOptions(instance, searchHighlightSearch) as SearchFieldRootProps)}
    />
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
