'use client'
import * as React from 'react'
import { usePart } from '../internals/primitive'
import type {
  Align,
  BaseUIComponentProps,
  Side,
  UseAnchorPositioningSharedParameters,
} from '../internals/primitive-popup'
import type { ToastObject } from './useToastManager'
import { useToastProviderContext } from './provider/ToastProviderContext'
import { PositionerScopeContext } from './scope'

/**
 * Positions the toast against the anchor.
 * Renders a `<div>` element.
 *
 * Documentation: [Base UI Toast](https://base-ui.com/react/components/toast)
 */
export const ToastPositioner = function ToastPositioner(componentProps: ToastPositioner.Props) {
  const { toast, children, ...props } = componentProps
  const instance = useToastProviderContext()
  const scope = React.useMemo(() => ({ instance, toast }), [instance, toast])
  const inner = (
    <PositionerScopeContext.Provider value={scope}>{children}</PositionerScopeContext.Provider>
  )
  const own = { ...props, toast, partKey: toast.id, children: inner }
  return usePart(instance, 'positioner', own, 'div')
} as unknown as React.ForwardRefExoticComponent<
  Omit<ToastPositioner.Props, 'ref'> & React.RefAttributes<HTMLDivElement>
>

export interface ToastPositionerState {
  /**
   * The side of the anchor the component is placed on.
   */
  side: Side
  /**
   * The alignment of the component relative to the anchor.
   */
  align: Align
  /**
   * Whether the anchor element is hidden.
   */
  anchorHidden: boolean
}

export interface ToastPositionerProps
  extends
    BaseUIComponentProps<'div', ToastPositionerState>,
    Omit<UseAnchorPositioningSharedParameters, 'side' | 'anchor'> {
  /**
   * An element to position the toast against.
   */
  anchor?: Element | null | undefined
  /**
   * Which side of the anchor element to align the toast against.
   * May automatically change to avoid collisions.
   * @default 'top'
   */
  side?: Side | undefined
  /**
   * The toast object associated with the positioner.
   */
  toast: ToastObject<any>
}

export namespace ToastPositioner {
  export type State = ToastPositionerState
  export type Props = ToastPositionerProps
}
