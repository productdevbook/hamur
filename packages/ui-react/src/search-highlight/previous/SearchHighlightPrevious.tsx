'use client'
import type * as React from 'react'
import type { SearchHighlightStepState as CoreSearchHighlightStepState } from '@hamur/ui-core'
import type { BaseUIComponentProps, NativeButtonProps } from '../../internals/types'
import { searchHighlightParts } from '../root/SearchHighlightRoot'

/**
 * Goes to the previous match.
 * Renders a `<button>` element.
 */
export const SearchHighlightPrevious =
  searchHighlightParts.Previous as unknown as React.ForwardRefExoticComponent<
    Omit<SearchHighlightPrevious.Props, 'ref'> & React.RefAttributes<HTMLButtonElement>
  >

export interface SearchHighlightPreviousState extends CoreSearchHighlightStepState {}

export interface SearchHighlightPreviousProps
  extends NativeButtonProps, BaseUIComponentProps<'button', SearchHighlightPreviousState> {}

export namespace SearchHighlightPrevious {
  export type State = SearchHighlightPreviousState
  export type Props = SearchHighlightPreviousProps
}
