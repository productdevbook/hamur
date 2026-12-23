'use client'
import type * as React from 'react'
import { getTruncatedTextPopupText } from '@hamur/ui-dom/truncated-text'
import { useSelect } from '../../internals/primitive'
import type {
  Align,
  BaseUIComponentProps,
  Side,
  TransitionStatus,
} from '../../internals/primitive-popup'
import { parts, useTruncatedTextInstance } from '../parts'

/**
 * A container for the whole string, which it shows when it has no children. Hidden from
 * assistive technology, which reads the whole string in the Text.
 * Renders a `<div>` element.
 */
export const TruncatedTextPopup = function TruncatedTextPopup(componentProps: Record<string, any>) {
  const text = useSelect(useTruncatedTextInstance(), getTruncatedTextPopupText)
  return (parts.Popup as (props: Record<string, any>) => React.ReactElement)({
    ...componentProps,
    children: componentProps.children ?? text,
  })
} as unknown as React.ForwardRefExoticComponent<
  Omit<TruncatedTextPopup.Props, 'ref'> & React.RefAttributes<HTMLDivElement>
>

export interface TruncatedTextPopupState {
  /**
   * Whether the tooltip is currently open.
   */
  open: boolean
  /**
   * The side of the anchor the component is placed on.
   */
  side: Side
  /**
   * The alignment of the component relative to the anchor.
   */
  align: Align
  /**
   * The transition status of the component.
   */
  transitionStatus: TransitionStatus
  /**
   * Whether transitions should be skipped.
   */
  instant: 'delay' | 'dismiss' | 'focus' | undefined
}

export interface TruncatedTextPopupProps extends BaseUIComponentProps<
  'div',
  TruncatedTextPopupState
> {}

export namespace TruncatedTextPopup {
  export type State = TruncatedTextPopupState
  export type Props = TruncatedTextPopupProps
}
