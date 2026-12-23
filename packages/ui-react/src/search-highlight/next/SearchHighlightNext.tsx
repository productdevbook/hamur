'use client'
import type * as React from 'react'
import type { SearchHighlightStepState as CoreSearchHighlightStepState } from '@hamur/ui-core'
import type { BaseUIComponentProps, NativeButtonProps } from '../../internals/types'
import { searchHighlightParts } from '../root/SearchHighlightRoot'

/**
 * Goes to the next match.
 * Renders a `<button>` element.
 */
export const SearchHighlightNext =
  searchHighlightParts.Next as unknown as React.ForwardRefExoticComponent<
    Omit<SearchHighlightNext.Props, 'ref'> & React.RefAttributes<HTMLButtonElement>
  >

export interface SearchHighlightNextState extends CoreSearchHighlightStepState {}

export interface SearchHighlightNextProps
  extends NativeButtonProps, BaseUIComponentProps<'button', SearchHighlightNextState> {}

export namespace SearchHighlightNext {
  export type State = SearchHighlightNextState
  export type Props = SearchHighlightNextProps
}
