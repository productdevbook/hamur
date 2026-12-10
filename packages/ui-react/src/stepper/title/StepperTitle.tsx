'use client'
import * as React from 'react'
import type { StepperItemState } from '@hamur/ui-core'
import { getStepperTitleStateText } from '@hamur/ui-dom/stepper'
import type { BaseUIComponentProps } from '../../internals/types'
import { useBaseUiId } from '../../internals/useBaseUiId'
import { usePart } from '../../internals/primitive'
import type { UsePartProps } from '../../internals/primitive'
import { stepperParts, useStepperInstance } from '../root/StepperRoot'
import { useStepperItemContext } from '../item/StepperItemContext'

/**
 * The step's name: it names the Trigger and the Panel, and ends with a visually hidden text of
 * the step's state (completed, error, optional).
 * Renders a `<span>` element.
 *
 * Documentation: [Base UI Stepper](https://base-ui.com/react/components/stepper)
 */
export function StepperTitle(componentProps: StepperTitle.Props) {
  const instance = useStepperInstance()
  const item = useStepperItemContext()
  const id = useBaseUiId(componentProps.id)
  const titleStateKey = React.useId()
  const stateText = getStepperTitleStateText(
    instance.state as never,
    instance.options as never,
    item,
  )
  const children = (
    <React.Fragment>
      {componentProps.children}
      {stateText ? (
        <stepperParts.TitleState partKey={titleStateKey}>{stateText}</stepperParts.TitleState>
      ) : null}
    </React.Fragment>
  )
  return usePart(
    instance,
    'title',
    { ...componentProps, item, id, children, partKey: React.useId() } as UsePartProps,
    'span',
  )
}

export interface StepperTitleState extends StepperItemState {}

export interface StepperTitleProps extends BaseUIComponentProps<'span', StepperTitleState> {}

export namespace StepperTitle {
  export type State = StepperTitleState
  export type Props = StepperTitleProps
}
