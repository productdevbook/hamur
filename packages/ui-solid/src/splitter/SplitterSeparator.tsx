import { createMemo, createUniqueId, untrack } from 'solid-js'
import type { JSX } from '@solidjs/web'
import type { SplitterOrientation, SplitterPrimaryPanel } from '@hamur/ui-core'
import { splitterPrimitive, splitterTags } from '@hamur/ui-dom/splitter'
import type { PartProps } from '../internals/Element'
import { usePart, useRootInstance } from '../internals/primitive'
import { withLiveProps } from '../internals/withProps'

/**
 * The line between two panels that resizes them, by pointer and by keyboard. Focusable from the
 * server on, with the values of the panel before it until the panels around it are known.
 * Renders a `<div>` element.
 *
 * Documentation: [Base UI Splitter](https://base-ui.com/react/components/splitter)
 */
export function SplitterSeparator(props: SplitterSeparatorProps): JSX.Element {
  const instance = useRootInstance(splitterPrimitive, 'Splitter')
  const own = withLiveProps(props, { key: { value: createUniqueId(), enumerable: true } })
  // Made with the Panels' elements, in their order, so it follows the Panel rendered before it.
  const element = createMemo(
    () => untrack(() => usePart(instance, 'separator', own, splitterTags.separator)),
    { lazy: true },
  )
  return element as unknown as JSX.Element
}

export interface SplitterSeparatorState {
  /**
   * The orientation of the line: across the layout axis.
   */
  orientation: SplitterOrientation
  /**
   * Whether the separator is dragged.
   */
  dragging: boolean
  /**
   * Whether the separator is disabled.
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

export interface SplitterSeparatorProps
  extends
    PartProps<SplitterSeparatorState>,
    Omit<JSX.HTMLAttributes<HTMLDivElement>, 'class' | 'style' | 'ref' | 'children'> {
  /**
   * The panel the separator reports and names itself after: the one before it or after it.
   * @default 'before'
   */
  primaryPanel?: SplitterPrimaryPanel | undefined
  /**
   * Whether the separator is static.
   * @default false
   */
  disabled?: boolean | undefined
  /**
   * The `aria-valuetext` of the primary panel's size, from the formatted value and the size in
   * percent.
   */
  getAriaValueText?: ((formattedValue: string, value: number) => string) | undefined
}

export namespace SplitterSeparator {
  export type State = SplitterSeparatorState
  export type Props = SplitterSeparatorProps
}
