'use client'
import type * as React from 'react'
import { useFloatingPanelToggle } from '../root/useFloatingPanelToggle'
import type {
  FloatingPanelToggleProps,
  FloatingPanelToggleState,
} from '../root/useFloatingPanelToggle'

/**
 * A toggle button for the maximized stage, pressed while the panel is maximized. Named by its text,
 * or by `labels.maximize` ("Maximize") when it has none; the name never changes with the stage.
 * Renders a `<button>` element.
 *
 * Documentation: [Base UI Floating Panel](https://base-ui.com/react/components/floating-panel)
 */
export function FloatingPanelMaximize(
  props: FloatingPanelMaximize.Props & { ref?: React.Ref<HTMLButtonElement> | undefined },
): React.JSX.Element | null {
  return useFloatingPanelToggle('maximize', props)
}

export interface FloatingPanelMaximizeState extends FloatingPanelToggleState {}

export interface FloatingPanelMaximizeProps extends FloatingPanelToggleProps {}

export namespace FloatingPanelMaximize {
  export type State = FloatingPanelMaximizeState
  export type Props = FloatingPanelMaximizeProps
}
