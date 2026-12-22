'use client'
import * as React from 'react'
import * as ReactDOM from 'react-dom'
import type {
  SplitterChangeReason,
  SplitterChangeSizes,
  SplitterOrientation,
  SplitterSize,
  SplitterValue,
} from '@hamur/ui-core'
import { getSplitterFallbackShare, splitterPrimitive, splitterTags } from '@hamur/ui-dom/splitter'
import type { SplitterApi, SplitterFallbackPanel } from '@hamur/ui-dom/splitter'
import { createParts, holdWrites } from '../../internals/primitive'
import type { RootCapability } from '../../internals/primitive'
import type { BaseUIComponentProps } from '../../internals/types'
import type { BaseUIChangeEventDetails } from '../../internals/createBaseUIEventDetails'
import { useDirection } from '../../internals/direction-context/DirectionContext'
import { SplitterPanel } from '../panel/SplitterPanel'

const direction: RootCapability = (instance, _options, props) => {
  const rtl = useDirection() === 'rtl'
  holdWrites(instance, () => (instance.api as SplitterApi).setRtl(rtl))
  return { props }
}

export const splitterParts = createParts(splitterPrimitive, splitterTags, direction)

const Root = splitterParts.Root as unknown as React.FC<Record<string, unknown>>

/** The Panels among `children`, through fragments, as the server renders them. */
function collectPanels(children: React.ReactNode, into: SplitterFallbackPanel[] = []) {
  React.Children.forEach(children, (child) => {
    if (!React.isValidElement(child)) {
      return
    }
    if (child.type === React.Fragment) {
      collectPanels((child.props as { children?: React.ReactNode }).children, into)
    } else if (child.type === SplitterPanel) {
      into.push(child.props as SplitterFallbackPanel)
    }
  })
  return into
}

/**
 * Groups the panels and the separators between them, and lays them out on its axis.
 * Renders a `<div>` element.
 *
 * Documentation: [Base UI Splitter](https://base-ui.com/react/components/splitter)
 */
export function SplitterRoot(
  props: SplitterRoot.Props & { ref?: React.Ref<HTMLDivElement> | undefined },
): React.JSX.Element {
  const fallbackShare = getSplitterFallbackShare(
    collectPanels(props.children),
    props.value,
    props.defaultValue,
  )
  return <Root {...props} fallbackShare={fallbackShare} flush={ReactDOM.flushSync} />
}

export interface SplitterRootState {
  /**
   * The layout axis.
   */
  orientation: SplitterOrientation
  /**
   * Whether a Separator is being dragged.
   */
  dragging: boolean
  /**
   * Whether the splitter is disabled.
   */
  disabled: boolean
}

export interface SplitterRootActions {
  /** Resizes a panel, by its `value`, to a size in percent or with a unit. */
  resize(panel: string, size: SplitterSize): void
  /** Collapses a collapsible panel to its `collapsedSize`. */
  collapse(panel: string): void
  /** Expands a collapsed panel to its size before collapsing. */
  expand(panel: string): void
  /** Returns to `defaultValue` and the panels' `defaultSize`. */
  reset(): void
}

export interface SplitterRootProps extends Omit<
  BaseUIComponentProps<'div', SplitterRootState>,
  'defaultValue' | 'onChange'
> {
  /**
   * Each panel's size in percent of the space the panels share, keyed by the panel's `value`.
   * Use when controlled.
   */
  value?: SplitterValue | undefined
  /**
   * The panels' sizes when the component is initially rendered, in percent, keyed by the panel's
   * `value`. Use when uncontrolled.
   */
  defaultValue?: SplitterValue | undefined
  /**
   * Event handler called on every change of the layout, including each move of a drag.
   * `eventDetails.trigger` is the Separator that moved, if one did, and
   * `eventDetails.getSizeInPixels(panel)` a panel's size in px.
   */
  onValueChange?:
    | ((value: SplitterValue, eventDetails: SplitterRoot.ChangeEventDetails) => void)
    | undefined
  /**
   * Event handler called when a change is committed: pointer release, each key press,
   * double-click and `actionsRef`. Not for container resizes or panels added and removed.
   */
  onValueCommitted?:
    | ((value: SplitterValue, eventDetails: SplitterRoot.ChangeEventDetails) => void)
    | undefined
  /**
   * The layout axis: `'horizontal'` puts the panels side by side.
   * @default 'horizontal'
   */
  orientation?: SplitterOrientation | undefined
  /**
   * Whether no Separator moves. `actionsRef` still works.
   * @default false
   */
  disabled?: boolean | undefined
  /**
   * How far an arrow key moves a Separator: a number in percent, or a string with `%`, `px`,
   * `rem`, `em`, `vw` or `vh`.
   * @default 1
   */
  step?: SplitterSize | undefined
  /**
   * How far Shift+Arrow, Page Up and Page Down move a Separator, in percent or with a unit.
   * @default 10
   */
  largeStep?: SplitterSize | undefined
  /**
   * The locale of the default `aria-valuetext`. Defaults to the runtime's locale.
   */
  locale?: Intl.LocalesArgument | undefined
  /**
   * A ref to imperative actions: `resize(panel, size)`, `collapse(panel)`, `expand(panel)` and
   * `reset()`, with reason `imperative-action`.
   */
  actionsRef?: React.RefObject<SplitterRoot.Actions | null> | undefined
}

export type SplitterRootChangeEventReason = SplitterChangeReason
export type SplitterRootChangeEventDetails = BaseUIChangeEventDetails<
  SplitterRoot.ChangeEventReason,
  SplitterChangeSizes
>

export namespace SplitterRoot {
  export type State = SplitterRootState
  export type Props = SplitterRootProps
  export type Actions = SplitterRootActions
  export type ChangeEventReason = SplitterRootChangeEventReason
  export type ChangeEventDetails = SplitterRootChangeEventDetails
}
