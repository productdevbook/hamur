import { createComponent } from 'solid-js'
import type { JSX } from '@solidjs/web'
import type { SearchHighlightStepState as CoreSearchHighlightStepState } from '@hamur/ui-core'
import type { PartProps } from '../internals/Element'
import { searchHighlightParts } from './SearchHighlightRoot'

/**
 * Goes to the next match.
 * Renders a `<button>` element.
 */
export function SearchHighlightNext(props: SearchHighlightNextProps): JSX.Element {
  return createComponent(searchHighlightParts.Next, props as never)
}

export interface SearchHighlightNextState extends CoreSearchHighlightStepState {}

export interface SearchHighlightNextProps
  extends
    PartProps<SearchHighlightNextState>,
    Omit<JSX.ButtonHTMLAttributes<HTMLButtonElement>, 'class' | 'style' | 'ref' | 'children'> {
  /**
   * Whether the component renders a native `<button>` element when replacing it via the `render`
   * prop. Set to `false` if the rendered element is not a button (for example, `<div>`).
   * @default true
   */
  nativeButton?: boolean | undefined
}

export namespace SearchHighlightNext {
  export type State = SearchHighlightNextState
  export type Props = SearchHighlightNextProps
}
