'use client'
import * as React from 'react'
import { useMergedRefs } from '@hamur/ui-utils/useMergedRefs'
import { getCompositeItemProps } from '@hamur/ui-dom/popups/compositeRoot'
import { useCompositeRootContext } from '../root/CompositeRootContext'
import { useCompositeListItem } from '../list/useCompositeListItem'
import type { UseCompositeListItemParameters } from '../list/useCompositeListItem'
import type { HTMLProps } from '../../types'

export interface UseCompositeItemParameters<Metadata> extends Pick<
  UseCompositeListItemParameters<Metadata>,
  'metadata' | 'guess' | 'index' | 'label'
> {}

export function useCompositeItem<Metadata>(params: UseCompositeItemParameters<Metadata> = {}) {
  const { highlightItemOnHover, highlightedIndex, onHighlightedIndexChange, onItemFocus } =
    useCompositeRootContext()
  const { ref, index } = useCompositeListItem(params)

  const itemRef = React.useRef<HTMLElement | null>(null)
  const mergedRef = useMergedRefs(ref, itemRef)

  const compositeProps: HTMLProps = getCompositeItemProps({
    index,
    highlightedIndex,
    highlightItemOnHover,
    onHighlightedIndexChange,
    onItemFocus,
    getElement: () => itemRef.current,
  })

  return {
    compositeProps,
    compositeRef: mergedRef as React.RefCallback<HTMLElement | null>,
    index,
  }
}
