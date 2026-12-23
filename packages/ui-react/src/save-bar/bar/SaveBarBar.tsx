'use client'
import * as React from 'react'
import { STICKY_CSS } from '@hamur/ui-core'
import { useCSPContext } from '../../internals/csp-context/CSPContext'
import type { BaseUIComponentProps } from '../../internals/types'
import { saveBarParts } from '../root/SaveBarRoot'

const Bar = saveBarParts.Bar as unknown as React.ForwardRefExoticComponent<
  Omit<SaveBarBar.Props, 'ref'> & React.RefAttributes<HTMLDivElement>
>

/**
 * The region with the message and the buttons, `inert` while there is nothing to save.
 * Renders a `<div>` element.
 */
export function SaveBarBar(componentProps: SaveBarBar.Props) {
  const { nonce, disableStyleElements } = useCSPContext()
  // Beside the Bar: as a child of it, the style would replace the children of a `render` element.
  return (
    <React.Fragment>
      {!disableStyleElements && (
        <style nonce={nonce} href="hamur-sticky" precedence="base-ui:low">
          {STICKY_CSS}
        </style>
      )}
      <Bar {...componentProps} />
    </React.Fragment>
  )
}

export interface SaveBarBarState {
  /**
   * Whether there are unsaved changes.
   */
  dirty: boolean
  /**
   * Whether a save is running.
   */
  pending: boolean
  /**
   * Whether the last save failed.
   */
  failed: boolean
  /**
   * Whether there is nothing to save.
   */
  hidden: boolean
  /**
   * Whether the bar is shifted from its place to hold its edge.
   */
  stuck: boolean
}

export interface SaveBarBarProps extends BaseUIComponentProps<'div', SaveBarBarState> {}

export namespace SaveBarBar {
  export type State = SaveBarBarState
  export type Props = SaveBarBarProps
}
