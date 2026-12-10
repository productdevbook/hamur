import { createUniqueId, merge } from 'solid-js'
import type { JSX } from '@solidjs/web'
import { floatingPanelPrimitive, floatingPanelTags } from '@hamur/ui-dom/floating-panel'
import type { PartProps } from '../internals/Element'
import { usePart, useRootInstance } from '../internals/primitive'
import type { UsePartProps } from '../internals/primitive'
import { withChildrenText } from '../internals/triggerText'

export interface FloatingPanelToggleState {
  /**
   * Whether the toggle's stage is the current one.
   */
  pressed: boolean
  /**
   * Whether the component should ignore user interaction.
   */
  disabled: boolean
}

export interface FloatingPanelToggleProps extends PartProps<FloatingPanelToggleState> {
  'aria-label'?: string | undefined
  'aria-labelledby'?: string | undefined
  /**
   * Whether the component renders a native `<button>` element when replacing it via the `render`
   * prop. Set to `false` if the rendered element is not a button (for example, `<div>`).
   * @default true
   */
  nativeButton?: boolean | undefined
  [attribute: string]: any
}

/** Maximize and Minimize: a toggle button for one stage, named by its text or by `labels`. */
export function useFloatingPanelToggle(
  kind: 'maximize' | 'minimize',
  props: FloatingPanelToggleProps,
): JSX.Element {
  const instance = useRootInstance(floatingPanelPrimitive, 'FloatingPanel')
  const own = merge(withChildrenText(props, instance, kind), { key: createUniqueId() })
  return usePart(instance, kind, own as UsePartProps, floatingPanelTags[kind])
}
