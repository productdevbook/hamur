'use client'
import type * as React from 'react'
import type { BaseUIComponentProps } from '../../internals/types'
import { comboboxParts } from '../root/ComboboxRoot'
import { ComboboxPortalContext } from './ComboboxPortalContext'

const Portal = comboboxParts.Portal

/**
 * A portal element that moves the popup to a different part of the DOM.
 * By default, the portal element is appended to `<body>`.
 * Renders a `<div>` element.
 *
 * Documentation: [Base UI Combobox](https://base-ui.com/react/components/combobox)
 */
export function ComboboxPortal(props: ComboboxPortal.Props & React.RefAttributes<HTMLDivElement>) {
  return (
    <ComboboxPortalContext.Provider value={Boolean(props.keepMounted)}>
      <Portal {...props} />
    </ComboboxPortalContext.Provider>
  )
}

export interface ComboboxPortalState {}

export interface ComboboxPortalProps extends BaseUIComponentProps<'div', ComboboxPortalState> {
  /**
   * Whether to keep the portal mounted in the DOM while the popup is hidden.
   * @default false
   */
  keepMounted?: boolean | undefined
  /**
   * A parent element to render the portal element into.
   */
  container?:
    | HTMLElement
    | ShadowRoot
    | React.RefObject<HTMLElement | ShadowRoot | null>
    | null
    | undefined
}

export namespace ComboboxPortal {
  export type State = ComboboxPortalState
  export type Props = ComboboxPortalProps
}
