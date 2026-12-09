'use client'
import * as React from 'react'
import type { SchedulerNavigationKind } from '@hamur/ui-dom/scheduler-primitive'
import type { BaseUIComponentProps, NativeButtonProps } from '../../internals/types'
import { usePart } from '../../internals/primitive'
import { useSchedulerInstance } from '../root/SchedulerRoot'
import type { SchedulerRootState } from '../root/SchedulerRoot'

const PARTS = {
  previous: ['prevButton', 'PrevButton'],
  next: ['nextButton', 'NextButton'],
  today: ['todayButton', 'TodayButton'],
} as const

/** The text of the children React renders, which names the button on the server. */
function getChildrenText(children: React.ReactNode): string {
  if (typeof children === 'string' || typeof children === 'number') {
    return String(children)
  }
  if (Array.isArray(children)) {
    return children.map(getChildrenText).join('')
  }
  if (React.isValidElement<{ children?: React.ReactNode; 'aria-hidden'?: unknown }>(children)) {
    const hidden = children.props['aria-hidden']
    return hidden === true || hidden === 'true' ? '' : getChildrenText(children.props.children)
  }
  return ''
}

/** The PrevButton, the NextButton and the TodayButton (row 42). */
export function useSchedulerNavigationButton(
  kind: SchedulerNavigationKind,
  componentProps: SchedulerNavigationButtonProps,
) {
  const [slot, part] = PARTS[kind]
  const instance = useSchedulerInstance(part)
  return usePart(
    instance,
    slot,
    { ...componentProps, text: getChildrenText(componentProps.children) },
    'button',
  )
}

export interface SchedulerNavigationButtonState extends SchedulerRootState {}

export interface SchedulerNavigationButtonProps
  extends NativeButtonProps, BaseUIComponentProps<'button', SchedulerNavigationButtonState> {
  /**
   * Whether the button stays focusable while the Root is disabled.
   * @default true
   */
  focusableWhenDisabled?: boolean | undefined
}
