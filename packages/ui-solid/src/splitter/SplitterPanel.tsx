import { createMemo, onCleanup, untrack } from 'solid-js'
import type { JSX } from '@solidjs/web'
import type { SplitterOrientation, SplitterResizeBehavior, SplitterSize } from '@hamur/ui-core'
import { splitterPrimitive, splitterTags } from '@hamur/ui-dom/splitter'
import type { PartProps } from '../internals/Element'
import { useBaseUiId } from '../internals/ids'
import { usePart, useRootInstance } from '../internals/primitive'
import { withLiveProps } from '../internals/withProps'
import { panelRegistryOf } from './SplitterRoot'

/**
 * A resizable panel. Its size is its entry in the Root's value, keyed by its `value`.
 * Renders a `<div>` element.
 *
 * Documentation: [Base UI Splitter](https://base-ui.com/react/components/splitter)
 */
export function SplitterPanel(props: SplitterPanelProps): JSX.Element {
  const instance = useRootInstance(splitterPrimitive, 'Splitter')
  const registry = panelRegistryOf(instance)
  const generated = useBaseUiId()
  const own = withLiveProps(props, {
    key: { get: () => props.value ?? generated(), enumerable: true },
    id: { get: () => (props.id as string | undefined) || generated(), enumerable: true },
  })
  onCleanup(registry.register(props))
  // Made when the Root resolves its children, after every Panel registered, so the share of the
  // Panels without a size counts them all on the server and on the first client render.
  const element = createMemo(
    () =>
      untrack(() => {
        registry.refresh()
        return usePart(instance, 'panel', own, splitterTags.panel)
      }),
    { lazy: true },
  )
  return element as unknown as JSX.Element
}

export interface SplitterPanelState {
  /**
   * The panel's size, in percent.
   */
  size: number
  /**
   * Whether the panel is collapsed.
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

export interface SplitterPanelProps
  extends
    PartProps<SplitterPanelState>,
    Omit<JSX.HTMLAttributes<HTMLDivElement>, 'class' | 'style' | 'ref' | 'children'> {
  /**
   * The key of the panel's size in the Root's value. A generated id when omitted.
   */
  value?: string | undefined
  /**
   * The panel's size when the Root's `value` and `defaultValue` have none: a number in percent,
   * or a string with a unit (`%`, `px`, `rem`, `em`, `vw`, `vh`).
   */
  defaultSize?: SplitterSize | undefined
  /**
   * The smallest size, in percent or with a unit.
   * @default 0
   */
  minSize?: SplitterSize | undefined
  /**
   * The largest size, in percent or with a unit.
   * @default 100
   */
  maxSize?: SplitterSize | undefined
  /**
   * Whether the panel collapses to `collapsedSize` below its `minSize`.
   * @default false
   */
  collapsible?: boolean | undefined
  /**
   * The size of the collapsed panel, in percent or with a unit.
   * @default 0
   */
  collapsedSize?: SplitterSize | undefined
  /**
   * How far above `collapsedSize` a shrinking panel collapses. Half the distance from
   * `collapsedSize` to `minSize` by default.
   */
  collapseThreshold?: SplitterSize | undefined
  /**
   * What the panel keeps when the container changes size: its share, or its size in pixels.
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
