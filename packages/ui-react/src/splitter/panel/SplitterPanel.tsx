'use client'
import type * as React from 'react'
import type { SplitterOrientation, SplitterResizeBehavior, SplitterSize } from '@hamur/ui-core'
import { splitterPrimitive, splitterTags } from '@hamur/ui-dom/splitter'
import { instanceContext, usePart, useRootInstance } from '../../internals/primitive'
import type { BaseUIComponentProps } from '../../internals/types'
import { useBaseUiId } from '../../internals/useBaseUiId'

const Context = instanceContext(splitterPrimitive)

/**
 * A resizable pane. Its size is its entry in the Root's value.
 * Renders a `<div>` element.
 *
 * Documentation: [Base UI Splitter](https://base-ui.com/react/components/splitter)
 */
export function SplitterPanel(
  props: SplitterPanel.Props & { ref?: React.Ref<HTMLDivElement> | undefined },
): React.JSX.Element | null {
  const instance = useRootInstance(Context, 'Splitter')
  const generatedKey = useBaseUiId()
  const id = useBaseUiId(props.id)
  const partKey = props.value ?? generatedKey ?? ''
  return usePart(instance, 'panel', { ...props, id, partKey }, splitterTags.panel)
}

export interface SplitterPanelState {
  /**
   * The panel's size, in percent of the space the panels share.
   */
  size: number
  /**
   * Whether the panel is collapsed to its `collapsedSize`.
   */
  collapsed: boolean
  /**
   * Whether the panel is disabled.
   */
  disabled: boolean
  /**
   * The layout axis.
   */
  orientation: SplitterOrientation
}

export interface SplitterPanelProps extends BaseUIComponentProps<'div', SplitterPanelState> {
  /**
   * The panel's key in the Root's value. A generated id when omitted.
   */
  value?: string | undefined
  /**
   * The panel's size when no `value` or `defaultValue` entry gives one: a number in percent, or
   * a string with `%`, `px`, `rem`, `em`, `vw` or `vh`.
   */
  defaultSize?: SplitterSize | undefined
  /**
   * The smallest size the panel can have, in percent or with a unit.
   * @default 0
   */
  minSize?: SplitterSize | undefined
  /**
   * The largest size the panel can have, in percent or with a unit.
   * @default 100
   */
  maxSize?: SplitterSize | undefined
  /**
   * Whether the panel collapses to its `collapsedSize` below its threshold.
   * @default false
   */
  collapsible?: boolean | undefined
  /**
   * The size of the panel when collapsed, in percent or with a unit.
   * @default 0
   */
  collapsedSize?: SplitterSize | undefined
  /**
   * How far above `collapsedSize` a shrinking panel collapses, in percent or with a unit.
   * Half the distance from `collapsedSize` to `minSize` by default.
   */
  collapseThreshold?: SplitterSize | undefined
  /**
   * How the panel's size follows a change of the container's size: `'preserve-pixel-size'`
   * keeps its size in pixels.
   * @default 'preserve-relative-size'
   */
  resizeBehavior?: SplitterResizeBehavior | undefined
  /**
   * Whether the panel neither gives nor takes space when a Separator moves.
   * @default false
   */
  disabled?: boolean | undefined
}

export namespace SplitterPanel {
  export type State = SplitterPanelState
  export type Props = SplitterPanelProps
}
