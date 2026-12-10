import { createComponent } from 'solid-js'
import type { JSX } from '@solidjs/web'
import type { FloatingPanelStage } from '@hamur/ui-core'
import type { PartProps } from '../internals/Element'
import { parts } from './FloatingPanelRoot'

/**
 * The panel's content, hidden while the panel is minimized.
 * Renders a `<div>` element.
 *
 * Documentation: [Base UI Floating Panel](https://base-ui.com/react/components/floating-panel)
 */
export function FloatingPanelBody(props: FloatingPanelBodyProps): JSX.Element {
  return createComponent(parts.Body, props as never)
}

export interface FloatingPanelBodyState {
  /**
   * The stage.
   */
  stage: FloatingPanelStage
}

export interface FloatingPanelBodyProps extends PartProps<FloatingPanelBodyState> {
  [attribute: string]: any
}

export namespace FloatingPanelBody {
  export type State = FloatingPanelBodyState
  export type Props = FloatingPanelBodyProps
}
