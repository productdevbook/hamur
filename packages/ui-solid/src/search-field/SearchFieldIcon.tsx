import { createComponent } from 'solid-js'
import type { JSX } from '@solidjs/web'
import type { PartProps } from '../internals/Element'
import { parts } from './SearchFieldRoot'

/**
 * A decorative search icon, always mounted and hidden from assistive technology.
 * Renders a `<span>` element.
 *
 * Documentation: [Base UI Search Field](https://base-ui.com/react/components/search-field)
 */
export function SearchFieldIcon(props: SearchFieldIconProps): JSX.Element {
  return createComponent(parts.Icon, props as never)
}

export interface SearchFieldIconState {
  /**
   * Whether the component should ignore user interaction.
   */
  disabled: boolean
  /**
   * Whether the application is loading results.
   */
  loading: boolean
}

export interface SearchFieldIconProps
  extends
    PartProps<SearchFieldIconState>,
    Omit<JSX.HTMLAttributes<HTMLSpanElement>, 'class' | 'style' | 'ref' | 'children'> {}

export namespace SearchFieldIcon {
  export type State = SearchFieldIconState
  export type Props = SearchFieldIconProps
}
