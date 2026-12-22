'use client'
import * as React from 'react'
import { HEADER_CSS } from '@hamur/ui-core'
import { headerPrimitive, headerTags } from '@hamur/ui-dom/header'
import type { HeaderStuckChangeDetails } from '@hamur/ui-dom/header'
import { useCSPContext } from '../../internals/csp-context/CSPContext'
import { createParts } from '../../internals/primitive'
import type { BaseUIComponentProps } from '../../internals/types'

const Root = createParts(headerPrimitive, headerTags)
  .Root as unknown as React.ForwardRefExoticComponent<
  Omit<HeaderRoot.Props, 'ref'> & React.RefAttributes<HTMLElement>
>

/**
 * The banner of the page, pinned to the top by its CSS and stacked with the other sticky layers.
 * Renders a `<header>` element.
 */
export function HeaderRoot(componentProps: HeaderRoot.Props) {
  const { nonce, disableStyleElements } = useCSPContext()
  // Beside the Root: as a child of it, the style would replace the children of a `render` element.
  return (
    <React.Fragment>
      {!disableStyleElements && (
        <style nonce={nonce} href="hamur-header" precedence="base-ui:low">
          {HEADER_CSS}
        </style>
      )}
      <Root {...componentProps} />
    </React.Fragment>
  )
}

export interface HeaderRootState {
  /**
   * Whether the header is shifted from its place to hold the top edge.
   */
  stuck: boolean
}

export type HeaderStuckChangeEventReason = HeaderStuckChangeDetails['reason']
export type HeaderStuckChangeEventDetails = HeaderStuckChangeDetails

export interface HeaderRootProps extends BaseUIComponentProps<'header', HeaderRootState> {
  /**
   * Whether the scroll container gets `scroll-padding` for the header, hidden Rows included, so focus
   * and anchors are not left under it. `false` leaves it to the app.
   * @default true
   */
  scrollPadding?: boolean | undefined
  /** Event handler called when the header starts or stops holding the top edge. */
  onStuckChange?:
    | ((stuck: boolean, eventDetails: HeaderStuckChangeEventDetails) => void)
    | undefined
}

export namespace HeaderRoot {
  export type State = HeaderRootState
  export type Props = HeaderRootProps
  export type StuckChangeEventReason = HeaderStuckChangeEventReason
  export type StuckChangeEventDetails = HeaderStuckChangeEventDetails
}
