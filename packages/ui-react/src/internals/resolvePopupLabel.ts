import * as React from 'react'
import { resolvePopupLabelledBy } from '@hamur/ui-dom/popups/menuPopup'
import { unwrapLazyRenderProp } from './useRenderElement'

interface PopupLabelProps {
  'aria-label'?: string | undefined
  'aria-labelledby'?: string | undefined
  render?: unknown
}

export function resolvePopupLabel(
  props: PopupLabelProps,
  activeTriggerElement: Element | null,
  activeTriggerId: string | null,
) {
  const render = unwrapLazyRenderProp(props.render)
  const renderedElementProps = React.isValidElement(render)
    ? (render.props as React.HTMLAttributes<HTMLElement>)
    : undefined
  const ariaLabel = props['aria-label'] ?? renderedElementProps?.['aria-label']
  const ariaLabelledBy = props['aria-labelledby'] ?? renderedElementProps?.['aria-labelledby']

  return resolvePopupLabelledBy(ariaLabel, ariaLabelledBy, activeTriggerElement, activeTriggerId)
}
