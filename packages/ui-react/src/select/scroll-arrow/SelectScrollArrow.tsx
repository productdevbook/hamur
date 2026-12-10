'use client'
import * as React from 'react'
import { useMergedRefs } from '@hamur/ui-utils/useMergedRefs'
import { usePart, useSelect } from '../../internals/primitive'
import type { BaseUIComponentProps } from '../../internals/types'
import type { Side } from '../../internals/useAnchorPositioning'
import { useTransitionStatus } from '../../internals/useTransitionStatus'
import type { TransitionStatus } from '../../internals/useTransitionStatus'
import { useOpenChangeComplete } from '../../internals/useOpenChangeComplete'
import { useSelectInstance } from '../root/useSelectInstance'

const upOf = (state: { scrollUp: boolean }) => state.scrollUp
const downOf = (state: { scrollDown: boolean }) => state.scrollDown

/**
 * @internal
 */
export function SelectScrollArrow(
  props: SelectScrollArrow.Props & React.RefAttributes<HTMLDivElement>,
) {
  const instance = useSelectInstance()
  const up = props.direction === 'up'
  const visible = useSelect(instance, up ? upOf : downOf)
  const { mounted, transitionStatus, setMounted } = useTransitionStatus(visible)
  const arrowRef = React.useRef<HTMLDivElement | null>(null)
  useOpenChangeComplete({
    open: visible,
    ref: arrowRef,
    onComplete() {
      if (!visible) setMounted(false)
    },
  })
  const own = {
    ...props,
    ref: useMergedRefs(props.ref, arrowRef),
    keepMounted: props.keepMounted || mounted,
    transitionStatus,
    children: props.children ?? (up ? '▲' : '▼'),
  }
  return usePart(instance, up ? 'scrollUpArrow' : 'scrollDownArrow', own, 'div')
}

export interface SelectScrollArrowState {
  /**
   * The direction of the element.
   */
  direction: 'up' | 'down'
  /**
   * Whether the element is visible.
   */
  visible: boolean
  /**
   * The side of the anchor the component is placed on.
   */
  side: Side | 'none'
  /**
   * The transition status of the component.
   */
  transitionStatus: TransitionStatus
}

export interface SelectScrollArrowProps extends BaseUIComponentProps<
  'div',
  SelectScrollArrowState
> {
  direction: 'up' | 'down'
  /**
   * Whether to keep the HTML element in the DOM while the select popup is not scrollable.
   * @default false
   */
  keepMounted?: boolean | undefined
}

export namespace SelectScrollArrow {
  export type State = SelectScrollArrowState
  export type Props = SelectScrollArrowProps
}
