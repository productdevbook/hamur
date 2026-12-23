'use client'
import * as React from 'react'
import { animatedImagePrimitive } from '@hamur/ui-dom/animated-image'
import { instanceContext, usePart, useRootInstance } from '../../internals/primitive'
import type { UsePartProps } from '../../internals/primitive'
import type { BaseUIComponentProps, NativeButtonProps } from '../../internals/types'
import { getChildrenText } from '../../utils/childrenText'
import type { AnimatedImageRootState } from '../root/AnimatedImageRoot'

/**
 * Stops and plays the image; named by what pressing it does and described by the Image. Place it
 * before the Image.
 * Renders a `<button>` element.
 */
export function AnimatedImagePlayControl(componentProps: AnimatedImagePlayControl.Props) {
  const text = getChildrenText(componentProps.children)
  const partKey = React.useId()
  return usePart(
    useRootInstance(instanceContext(animatedImagePrimitive), 'AnimatedImage'),
    'playControl',
    { ...componentProps, partKey, text } as UsePartProps,
    'button',
  )
}

export interface AnimatedImagePlayControlState extends AnimatedImageRootState {}

export interface AnimatedImagePlayControlProps
  extends NativeButtonProps, BaseUIComponentProps<'button', AnimatedImagePlayControlState> {}

export namespace AnimatedImagePlayControl {
  export type State = AnimatedImagePlayControlState
  export type Props = AnimatedImagePlayControlProps
}
