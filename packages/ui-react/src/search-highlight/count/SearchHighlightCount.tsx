'use client'
import type * as React from 'react'
import { isSearchHighlightQuery } from '@hamur/ui-core'
import type { SearchHighlightState } from '@hamur/ui-core'
import { searchHighlightCountText, searchHighlightPrimitive } from '@hamur/ui-dom/search-highlight'
import type { BaseUIComponentProps } from '../../internals/types'
import { instanceContext, usePart, useRootInstance, useSelect } from '../../internals/primitive'
import type { UsePartProps } from '../../internals/primitive'

const selectQuery = (state: { query: string }) => state.query
const selectIndex = (state: { index: number }) => state.index
const selectCount = (state: { count: number }) => state.count
const selectLimited = (state: { limited: boolean }) => state.limited
const selectMinLength = (_: unknown, options: { minLength: number }) => options.minLength

/**
 * The position of the current match and the number of matches, hidden from assistive technology,
 * which gets them from the status region.
 * Renders a `<div>` element.
 */
export function SearchHighlightCount(componentProps: SearchHighlightCount.Props) {
  const instance = useRootInstance(instanceContext(searchHighlightPrimitive), 'SearchHighlight')
  const query = useSelect(instance, selectQuery)
  const index = useSelect(instance, selectIndex)
  const count = useSelect(instance, selectCount)
  const limited = useSelect(instance, selectLimited)
  const minLength = useSelect(instance, selectMinLength)
  const text = useSelect(instance, searchHighlightCountText)
  const { children } = componentProps
  const content =
    typeof children === 'function'
      ? children({
          query,
          index,
          count,
          limited,
          searching: isSearchHighlightQuery(query, minLength),
        })
      : (children ?? text)
  return usePart(instance, 'count', { ...componentProps, children: content } as UsePartProps, 'div')
}

export interface SearchHighlightCountState extends SearchHighlightState {}

export interface SearchHighlightCountProps extends Omit<
  BaseUIComponentProps<'div', SearchHighlightCountState>,
  'children'
> {
  /** Replaces the text: content of your own, or a function of the state. */
  children?: React.ReactNode | ((state: SearchHighlightCountState) => React.ReactNode)
}

export namespace SearchHighlightCount {
  export type State = SearchHighlightCountState
  export type Props = SearchHighlightCountProps
}
