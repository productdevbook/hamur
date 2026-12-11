'use client'
import * as React from 'react'
import type { SplitterOrientation, SplitterPrimaryPanel } from '@hamur/ui-core'
import { splitterPrimitive, splitterTags } from '@hamur/ui-dom/splitter'
import { instanceContext, usePart, useRootInstance } from '../../internals/primitive'
import type { BaseUIComponentProps } from '../../internals/types'

const Context = instanceContext(splitterPrimitive)

/**
 * The line between two panels that resizes them, by pointer and by keyboard. It is focusable from
 * the server on, with the values of the panel before it until the panels around it are known.
 * Renders a `<div>` element.
 *
 * Documentation: [Base UI Splitter](https://base-ui.com/react/components/splitter)
 */
export function SplitterSeparator(
  props: SplitterSeparator.Props & { ref?: React.Ref<HTMLDivElement> | undefined },
): React.JSX.Element | null {
  const instance = useRootInstance(Context, 'Splitter')
  const partKey = React.useId()
  return usePart(instance, 'separator', { ...props, partKey }, splitterTags.separator)
}

export interface SplitterSeparatorState {
  /**
   * The line the separator draws: `vertical` in a horizontal splitter.
   */
  orientation: SplitterOrientation
  /**
   * Whether the separator is being dragged.
   */
  dragging: boolean
  /**
   * Whether the separator is disabled, or the splitter is.
   */
  disabled: boolean
  /**
   * Whether the primary panel is at the smallest size it can reach.
   */
  atMin: boolean
  /**
   * Whether the primary panel is at the largest size it can reach.
   */
  atMax: boolean
}

export interface SplitterSeparatorProps extends BaseUIComponentProps<
  'div',
  SplitterSeparatorState
> {
  /**
   * The panel the separator reports and names itself after: the one before it or after it.
   * @default 'before'
   */
  primaryPanel?: SplitterPrimaryPanel | undefined
  /**
   * Whether the separator is static: not focusable, no values, does not move.
   * @default false
   */
  disabled?: boolean | undefined
  /**
   * Accepts a function which returns a string value that provides a user-friendly name for the
   * current size of the primary panel.
   */
  getAriaValueText?: ((formattedValue: string, value: number) => string) | undefined
}

export namespace SplitterSeparator {
  export type State = SplitterSeparatorState
  export type Props = SplitterSeparatorProps
}
