'use client'
import * as React from 'react'
import { isComboboxValueSelected } from '@hamur/ui-dom/combobox-primitive'
import { useMergedRefs } from '@hamur/ui-utils/useMergedRefs'
import type { BaseUIComponentProps } from '../../internals/types'
import { usePart, useSelect } from '../../internals/primitive'
import type { TransitionStatus } from '../../internals/useTransitionStatus'
import { useTransitionStatus } from '../../internals/useTransitionStatus'
import { useOpenChangeComplete } from '../../internals/useOpenChangeComplete'
import { useComboboxInstance } from '../root/useComboboxInstance'
import { useComboboxItemContext } from '../item/ComboboxItemContext'

const selectors = new Map<unknown, (state: any, options: any) => boolean>()
const selectedOf = (value: unknown) => {
  let select = selectors.get(value)
  if (!select) {
    select = (state, options) => isComboboxValueSelected(state, options, value)
    selectors.set(value, select)
  }
  return select
}

/**
 * Indicates whether the item is selected.
 * Renders a `<span>` element.
 *
 * Documentation: [Base UI Combobox](https://base-ui.com/react/components/combobox)
 */
export function ComboboxItemIndicator(
  props: ComboboxItemIndicator.Props & React.RefAttributes<HTMLSpanElement>,
) {
  const instance = useComboboxInstance()
  const { value } = useComboboxItemContext()
  const selected = useSelect(instance, selectedOf(value))
  const { transitionStatus, setMounted } = useTransitionStatus(selected)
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
    transitionStatus,
  }
  return usePart(instance, 'itemIndicator', own, 'span')
}

export interface ComboboxItemIndicatorProps extends BaseUIComponentProps<
  'span',
  ComboboxItemIndicatorState
> {
  children?: React.ReactNode
  /**
   * Whether to keep the HTML element in the DOM when the item is not selected.
   * @default false
   */
  keepMounted?: boolean | undefined
}

export interface ComboboxItemIndicatorState {
  /**
   * Whether the item is selected.
   */
  selected: boolean
  /**
   * The transition status of the component.
   */
  transitionStatus: TransitionStatus
}

export namespace ComboboxItemIndicator {
  export type Props = ComboboxItemIndicatorProps
  export type State = ComboboxItemIndicatorState
}
