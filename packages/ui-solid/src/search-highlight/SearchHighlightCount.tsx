import type { JSX } from '@solidjs/web'
import { isSearchHighlightQuery } from '@hamur/ui-core'
import type { SearchHighlightState } from '@hamur/ui-core'
import { searchHighlightCountText, searchHighlightPrimitive } from '@hamur/ui-dom/search-highlight'
import type { PartProps } from '../internals/Element'
import { usePart, useRootInstance, useSelect } from '../internals/primitive'
import { withProps } from '../internals/withProps'

/**
 * The position of the current match and the number of matches, hidden from assistive technology,
 * which gets them from the status region.
 * Renders a `<div>` element.
 */
export function SearchHighlightCount(props: SearchHighlightCountProps): JSX.Element {
  const instance = useRootInstance(searchHighlightPrimitive, 'SearchHighlight')
  const query = useSelect(instance, (state) => state.query as string)
  const index = useSelect(instance, (state) => state.index as number)
  const count = useSelect(instance, (state) => state.count as number)
  const limited = useSelect(instance, (state) => state.limited as boolean)
  const minLength = useSelect(instance, (_, options) => options.minLength as number)
  const text = useSelect(instance, searchHighlightCountText)
  return usePart(
    instance,
    'count',
    withProps(props, {
      children: {
        get: () => {
          const { children } = props
          return typeof children === 'function' && children.length
            ? (children as (state: SearchHighlightState) => JSX.Element)({
                query: query(),
                index: index(),
                count: count(),
                limited: limited(),
                searching: isSearchHighlightQuery(query(), minLength()),
              })
            : ((children as JSX.Element) ?? text())
        },
        enumerable: true,
      },
    }),
    'div',
  )
}

export interface SearchHighlightCountState extends SearchHighlightState {}

export interface SearchHighlightCountProps
  extends
    PartProps<SearchHighlightCountState>,
    Omit<JSX.HTMLAttributes<HTMLDivElement>, 'class' | 'style' | 'ref' | 'children'> {}

export namespace SearchHighlightCount {
  export type State = SearchHighlightCountState
  export type Props = SearchHighlightCountProps
}
