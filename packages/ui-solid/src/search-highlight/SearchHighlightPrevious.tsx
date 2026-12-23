import { createComponent } from 'solid-js'
import type { JSX } from '@solidjs/web'
import type { SearchHighlightStepState as CoreSearchHighlightStepState } from '@hamur/ui-core'
import type { PartProps } from '../internals/Element'
import { searchHighlightParts } from './SearchHighlightRoot'

/**
 * Goes to the previous match.
 * Renders a `<button>` element.
 */
export function SearchHighlightPrevious(props: SearchHighlightPreviousProps): JSX.Element {
  return createComponent(searchHighlightParts.Previous, props as never)
}

export interface SearchHighlightPreviousState extends CoreSearchHighlightStepState {}

export interface SearchHighlightPreviousProps
  extends
    PartProps<SearchHighlightPreviousState>,
    Omit<JSX.ButtonHTMLAttributes<HTMLButtonElement>, 'class' | 'style' | 'ref' | 'children'> {
  /**
   * Whether the component renders a native `<button>` element when replacing it via the `render`
   * prop. Set to `false` if the rendered element is not a button (for example, `<div>`).
   * @default true
   */
  nativeButton?: boolean | undefined
}

export namespace SearchHighlightPrevious {
  export type State = SearchHighlightPreviousState
  export type Props = SearchHighlightPreviousProps
}
