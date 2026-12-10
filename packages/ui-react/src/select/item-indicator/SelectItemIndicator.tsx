'use client'
import * as React from 'react'
import { useMergedRefs } from '@hamur/ui-utils/useMergedRefs'
import { usePart, useSelect } from '../../internals/primitive'
import type { BaseUIComponentProps } from '../../internals/types'
import { useTransitionStatus } from '../../internals/useTransitionStatus'
import type { TransitionStatus } from '../../internals/useTransitionStatus'
import { useOpenChangeComplete } from '../../internals/useOpenChangeComplete'
import { useSelectInstance } from '../root/useSelectInstance'
import { SelectItemContext } from '../item/SelectItemContext'
import { isSelectItemSelected } from '@hamur/ui-dom/select'

const selectedOf = memoSelected()

/**
 * Indicates whether the select item is selected.
 * Renders a `<span>` element.
 *
 * Documentation: [Base UI Select](https://base-ui.com/react/components/select)
 */
export function SelectItemIndicator(
  props: SelectItemIndicator.Props & React.RefAttributes<HTMLSpanElement>,
) {
  const instance = useSelectInstance()
  const value = React.useContext(SelectItemContext)
  const selected = useSelect(instance, selectedOf(value))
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
    children: '✔️',
    ...props,
    partKey: React.useId(),
    ref: useMergedRefs(props.ref, indicatorRef),
    value,
    keepMounted: props.keepMounted || mounted,
    transitionStatus,
  }
  return usePart(instance, 'itemIndicator', own, 'span')
}

function memoSelected() {
  const cache = new Map<unknown, (state: any, options: any) => boolean>()
  return (value: unknown) => {
    let select = cache.get(value)
    if (!select) {
      select = (state, options) => isSelectItemSelected(state, options, value)
      cache.set(value, select)
    }
    return select
  }
}

export interface SelectItemIndicatorState {
  /**
   * Whether the item is selected.
   */
  selected: boolean
  /**
   * The transition status of the component.
   */
  transitionStatus: TransitionStatus
}

export interface SelectItemIndicatorProps extends BaseUIComponentProps<
  'span',
  SelectItemIndicatorState
> {
  children?: React.ReactNode
  /**
   * Whether to keep the HTML element in the DOM when the item is not selected.
   */
  keepMounted?: boolean | undefined
}

export namespace SelectItemIndicator {
  export type State = SelectItemIndicatorState
  export type Props = SelectItemIndicatorProps
}
