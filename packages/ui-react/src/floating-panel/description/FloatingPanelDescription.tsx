'use client'
import type * as React from 'react'
import { floatingPanelPrimitive, floatingPanelTags } from '@hamur/ui-dom/floating-panel'
import { popupParts } from '../../internals/primitive-popup'
import type { BaseUIComponentProps } from '../../internals/types'

/**
 * A paragraph with additional information about the floating panel.
 * Renders a `<p>` element.
 *
 * Documentation: [Base UI Floating Panel](https://base-ui.com/react/components/floating-panel)
 */
export const FloatingPanelDescription = popupParts(
  floatingPanelPrimitive,
  floatingPanelTags,
  'FloatingPanel',
).Description as unknown as FloatingPanelDescription

export interface FloatingPanelDescriptionProps extends BaseUIComponentProps<
  'p',
  FloatingPanelDescriptionState
> {}

export interface FloatingPanelDescriptionState {}

export interface FloatingPanelDescription {
  (componentProps: FloatingPanelDescriptionProps): React.JSX.Element
}

export namespace FloatingPanelDescription {
  export type Props = FloatingPanelDescriptionProps
  export type State = FloatingPanelDescriptionState
}
