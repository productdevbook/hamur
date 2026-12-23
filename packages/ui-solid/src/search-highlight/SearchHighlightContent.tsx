import { createComponent } from 'solid-js'
import type { JSX } from '@solidjs/web'
import type { SearchHighlightState as CoreSearchHighlightState } from '@hamur/ui-core'
import type { PartProps } from '../internals/Element'
import { searchHighlightParts } from './SearchHighlightRoot'

/**
 * The region that is searched. Its elements are not changed; an element with
 * `data-search-highlight-ignore` is left out.
 * Renders a `<div>` element.
 */
export function SearchHighlightContent(props: SearchHighlightContentProps): JSX.Element {
  return createComponent(searchHighlightParts.Content, props as never)
}

export interface SearchHighlightContentState extends CoreSearchHighlightState {}

export interface SearchHighlightContentProps
  extends
    PartProps<SearchHighlightContentState>,
    Omit<JSX.HTMLAttributes<HTMLDivElement>, 'class' | 'style' | 'ref' | 'children'> {}

export namespace SearchHighlightContent {
  export type State = SearchHighlightContentState
  export type Props = SearchHighlightContentProps
}
