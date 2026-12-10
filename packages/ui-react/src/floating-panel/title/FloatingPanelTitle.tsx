'use client'
import type * as React from 'react'
import { floatingPanelPrimitive, floatingPanelTags } from '@hamur/ui-dom/floating-panel'
import { popupParts } from '../../internals/primitive-popup'
import type { BaseUIComponentProps } from '../../internals/types'

/**
 * A heading that labels the floating panel.
 * Renders an `<h2>` element.
 *
 * Documentation: [Base UI Floating Panel](https://base-ui.com/react/components/floating-panel)
 */
export const FloatingPanelTitle = popupParts(
  floatingPanelPrimitive,
  floatingPanelTags,
  'FloatingPanel',
).Title as unknown as FloatingPanelTitle

export interface FloatingPanelTitleProps extends BaseUIComponentProps<
  'h2',
  FloatingPanelTitleState
> {}

export interface FloatingPanelTitleState {}

export interface FloatingPanelTitle {
  (componentProps: FloatingPanelTitleProps): React.JSX.Element
}

export namespace FloatingPanelTitle {
  export type Props = FloatingPanelTitleProps
  export type State = FloatingPanelTitleState
}
