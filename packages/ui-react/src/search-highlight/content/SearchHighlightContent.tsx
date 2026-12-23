'use client'
import type * as React from 'react'
import type { SearchHighlightState as CoreSearchHighlightState } from '@hamur/ui-core'
import type { BaseUIComponentProps } from '../../internals/types'
import { searchHighlightParts } from '../root/SearchHighlightRoot'

/**
 * The region that is searched. Its elements are not changed; an element with
 * `data-search-highlight-ignore` is left out.
 * Renders a `<div>` element.
 */
export const SearchHighlightContent =
  searchHighlightParts.Content as unknown as React.ForwardRefExoticComponent<
    Omit<SearchHighlightContent.Props, 'ref'> & React.RefAttributes<HTMLDivElement>
  >

export interface SearchHighlightContentState extends CoreSearchHighlightState {}

export interface SearchHighlightContentProps extends BaseUIComponentProps<
  'div',
  SearchHighlightContentState
> {}

export namespace SearchHighlightContent {
  export type State = SearchHighlightContentState
  export type Props = SearchHighlightContentProps
}
