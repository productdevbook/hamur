'use client'
import type * as React from 'react'
import type { BaseUIComponentProps } from '../../internals/types'
import { usePart } from '../../internals/primitive'
import type { UsePartProps } from '../../internals/primitive'
import { useRenderElement } from '../../internals/useRenderElement'
import { useCascaderInstance, useInCascaderRoot } from '../root/CascaderRoot'

const STATUS = { role: 'status', 'aria-live': 'polite', 'aria-atomic': true } as const

function CascaderStatusPart(componentProps: CascaderStatus.Props) {
  return usePart(useCascaderInstance(), 'status', componentProps as UsePartProps, 'div')
}

/** Outside a Root the Status is a plain region, as before. */
function PlainStatus(componentProps: CascaderStatus.Props & { ref?: React.Ref<HTMLDivElement> }) {
  const { render, className, style, ref, ...elementProps } = componentProps
  return useRenderElement('div', componentProps, { ref, props: [STATUS, elementProps] })
}

/**
 * A polite status region for the app's text, such as the number of results.
 * Renders a `<div>` element.
 *
 * Documentation: [Base UI Cascader](https://base-ui.com/react/components/cascader)
 */
export const CascaderStatus = function CascaderStatus(componentProps: CascaderStatus.Props) {
  return useInCascaderRoot() ? (
    <CascaderStatusPart {...componentProps} />
  ) : (
    <PlainStatus {...componentProps} />
  )
} as unknown as React.ForwardRefExoticComponent<
  Omit<CascaderStatus.Props, 'ref'> & React.RefAttributes<HTMLDivElement>
>

export interface CascaderStatusState {}

export interface CascaderStatusProps extends BaseUIComponentProps<'div', CascaderStatusState> {}

export namespace CascaderStatus {
  export type State = CascaderStatusState
  export type Props = CascaderStatusProps
}
