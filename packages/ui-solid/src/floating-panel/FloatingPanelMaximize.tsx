import type { JSX } from '@solidjs/web'
import { useFloatingPanelToggle } from './FloatingPanelToggle'
import type { FloatingPanelToggleProps, FloatingPanelToggleState } from './FloatingPanelToggle'

/**
 * A toggle button for the maximized stage, pressed while the panel is maximized. Named by its text,
 * or by `labels.maximize` ("Maximize") when it has none; the name never changes with the stage.
 * Renders a `<button>` element.
 *
 * Documentation: [Base UI Floating Panel](https://base-ui.com/react/components/floating-panel)
 */
export function FloatingPanelMaximize(props: FloatingPanelMaximizeProps): JSX.Element {
  return useFloatingPanelToggle('maximize', props)
}

export interface FloatingPanelMaximizeState extends FloatingPanelToggleState {}

export interface FloatingPanelMaximizeProps extends FloatingPanelToggleProps {}

export namespace FloatingPanelMaximize {
  export type State = FloatingPanelMaximizeState
  export type Props = FloatingPanelMaximizeProps
}
