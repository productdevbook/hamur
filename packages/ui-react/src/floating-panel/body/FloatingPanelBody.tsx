'use client'
import type * as React from 'react'
import type { FloatingPanelStage } from '@hamur/ui-core'
import { floatingPanelPrimitive, floatingPanelTags } from '@hamur/ui-dom/floating-panel'
import type { BaseUIComponentProps } from '../../internals/types'
import { popupParts } from '../../internals/primitive-popup'

const parts = popupParts(floatingPanelPrimitive, floatingPanelTags, 'FloatingPanel')

/**
 * The panel's content, hidden while the panel is minimized.
 * Renders a `<div>` element.
 *
 * Documentation: [Base UI Floating Panel](https://base-ui.com/react/components/floating-panel)
 */
export const FloatingPanelBody = parts.Body as unknown as React.ForwardRefExoticComponent<
  Omit<FloatingPanelBody.Props, 'ref'> & React.RefAttributes<HTMLDivElement>
>

export interface FloatingPanelBodyState {
  /**
   * The stage.
   */
  stage: FloatingPanelStage
}

export interface FloatingPanelBodyProps extends BaseUIComponentProps<
  'div',
  FloatingPanelBodyState
> {}

export namespace FloatingPanelBody {
  export type State = FloatingPanelBodyState
  export type Props = FloatingPanelBodyProps
}
