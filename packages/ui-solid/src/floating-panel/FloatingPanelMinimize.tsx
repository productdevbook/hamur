import type { JSX } from '@solidjs/web'
import { useFloatingPanelToggle } from './FloatingPanelToggle'
import type { FloatingPanelToggleProps, FloatingPanelToggleState } from './FloatingPanelToggle'

/**
 * A toggle button for the minimized stage, pressed while the panel is minimized. Named by its text,
 * or by `labels.minimize` ("Minimize") when it has none; the name never changes with the stage.
 * Renders a `<button>` element.
 *
 * Documentation: [Base UI Floating Panel](https://base-ui.com/react/components/floating-panel)
 */
export function FloatingPanelMinimize(props: FloatingPanelMinimizeProps): JSX.Element {
  return useFloatingPanelToggle('minimize', props)
}

export interface FloatingPanelMinimizeState extends FloatingPanelToggleState {}

export interface FloatingPanelMinimizeProps extends FloatingPanelToggleProps {}

export namespace FloatingPanelMinimize {
  export type State = FloatingPanelMinimizeState
  export type Props = FloatingPanelMinimizeProps
}
