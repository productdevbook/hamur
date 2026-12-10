'use client'
import * as React from 'react'
import { isListboxValueSelected, listboxValueOf } from '@hamur/ui-dom/listbox'
import { useMergedRefs } from '@hamur/ui-utils/useMergedRefs'
import { usePart, useSelect } from '../../internals/primitive'
import type { BaseUIComponentProps } from '../../internals/types'
import { useTransitionStatus } from '../../internals/useTransitionStatus'
import type { TransitionStatus } from '../../internals/useTransitionStatus'
import { useOpenChangeComplete } from '../../internals/useOpenChangeComplete'
import { useListboxInstance } from '../root/ListboxRoot'
import { ListboxItemContext } from '../item/ListboxItemContext'

const selectValue = (state: any, options: any) => listboxValueOf(state, options)

/**
 * Indicates whether the listbox item is selected.
 * Renders a `<span>` element.
 *
 * Documentation: [Base UI Listbox](https://base-ui.com/react/components/listbox)
 */
export function ListboxItemIndicator(
  props: ListboxItemIndicator.Props & React.RefAttributes<HTMLSpanElement>,
) {
  const instance = useListboxInstance()
  const value = React.useContext(ListboxItemContext)
  const selected = isListboxValueSelected(
    instance.state as never,
    instance.options as never,
    value,
    useSelect(instance, selectValue),
  )
  // The enter and exit of the indicator: it stays mounted until its exit animation ends.
  const { mounted, setMounted, transitionStatus } = useTransitionStatus(selected)
  const indicatorRef = React.useRef<HTMLSpanElement | null>(null)
  useOpenChangeComplete({
    batch: true,
    enabled: !selected,
    open: selected,
    ref: indicatorRef,
    onComplete() {
      if (!selected) setMounted(false)
    },
  })
  const own = {
    ...props,
    partKey: React.useId(),
    ref: useMergedRefs(props.ref, indicatorRef),
    value,
    keepMounted: props.keepMounted || mounted,
    transitionStatus,
    children: props.children ?? '✔️',
  }
  return usePart(instance, 'itemIndicator', own, 'span')
}

export interface ListboxItemIndicatorState {
  /**
   * Whether the item is selected.
   */
  selected: boolean
  /**
   * The transition status of the component.
   */
  transitionStatus: TransitionStatus
}

export interface ListboxItemIndicatorProps extends BaseUIComponentProps<
  'span',
  ListboxItemIndicatorState
> {
  children?: React.ReactNode
  /**
   * Whether to keep the HTML element in the DOM when the item is not selected.
   */
  keepMounted?: boolean | undefined
}

export namespace ListboxItemIndicator {
  export type State = ListboxItemIndicatorState
  export type Props = ListboxItemIndicatorProps
}
