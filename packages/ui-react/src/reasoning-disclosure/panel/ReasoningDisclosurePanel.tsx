'use client'
import type * as React from 'react'
import type { ReasoningDisclosureRunStatus } from '@hamur/ui-core'
import { getReasoningDisclosurePanelAnimationOverride } from '@hamur/ui-dom/reasoning-disclosure'
import { usePart } from '../../internals/primitive'
import type { UsePartProps } from '../../internals/primitive'
import type { BaseUIComponentProps } from '../../internals/types'
import { resolveStyle } from '../../utils/resolveStyle'
import { useReasoningDisclosureInstance } from '../root/ReasoningDisclosureRoot'

/**
 * The panel with the output.
 * Renders a `<div>` element.
 */
export const ReasoningDisclosurePanel = function ReasoningDisclosurePanel(
  componentProps: ReasoningDisclosurePanel.Props,
) {
  const instance = useReasoningDisclosureInstance()
  const { style } = componentProps
  const props = {
    ...componentProps,
    // The temporary `animation-name: none` wins over the author's inline styles.
    style: (state: ReasoningDisclosurePanelState) => {
      const override = getReasoningDisclosurePanelAnimationOverride(instance)
      const own = resolveStyle(style, state)
      return override ? { ...own, ...override } : own
    },
  } as UsePartProps
  // An empty or undefined `id` takes the generated one.
  if (!props.id) delete props.id
  return usePart(instance, 'panel', props, 'div')
} as unknown as React.ForwardRefExoticComponent<
  Omit<ReasoningDisclosurePanel.Props, 'ref'> & React.RefAttributes<HTMLDivElement>
>

export interface ReasoningDisclosurePanelState {
  /** Where the work the block shows stands. */
  status: ReasoningDisclosureRunStatus
  /** Whether the panel is currently open. */
  open: boolean
  transitionStatus: 'starting' | 'ending' | 'idle' | undefined
}

export interface ReasoningDisclosurePanelProps extends BaseUIComponentProps<
  'div',
  ReasoningDisclosurePanelState
> {
  /**
   * Allows the browser's built-in page search to find and expand the panel contents.
   *
   * Overrides the `keepMounted` prop and uses `hidden="until-found"` to hide the element
   * without removing it from the DOM.
   * @default false
   */
  hiddenUntilFound?: boolean | undefined
  /**
   * Whether to keep the element in the DOM while the panel is closed.
   * This prop is ignored when `hiddenUntilFound` is used.
   * @default false
   */
  keepMounted?: boolean | undefined
}

export namespace ReasoningDisclosurePanel {
  export type State = ReasoningDisclosurePanelState
  export type Props = ReasoningDisclosurePanelProps
}
