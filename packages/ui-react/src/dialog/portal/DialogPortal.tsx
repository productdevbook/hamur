'use client'
import type * as React from 'react'
import { dialogPrimitive, dialogTags } from '@hamur/ui-dom/dialog'
import { popupParts } from '../../internals/primitive-popup'
import type { BaseUIComponentProps } from '../../internals/primitive-popup'

/**
 * A portal element that moves the popup to a different part of the DOM.
 * By default, the portal element is appended to `<body>`.
 * Renders a `<div>` element.
 *
 * Documentation: [Base UI Dialog](https://base-ui.com/react/components/dialog)
 */
export const DialogPortal = popupParts(dialogPrimitive, dialogTags, 'Dialog')
  .Portal as unknown as React.ForwardRefExoticComponent<
  Omit<DialogPortal.Props, 'ref'> & React.RefAttributes<HTMLDivElement>
>

export interface DialogPortalState {}

export interface DialogPortalProps extends BaseUIComponentProps<'div', DialogPortalState> {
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

export namespace DialogPortal {
  export type State = DialogPortalState
  export type Props = DialogPortalProps
}
