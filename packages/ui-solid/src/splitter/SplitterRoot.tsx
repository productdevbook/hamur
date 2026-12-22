import { createComponent, createRenderEffect, createSignal, flush, merge, untrack } from 'solid-js'
import { isServer } from '@solidjs/web'
import type { JSX } from '@solidjs/web'
import type {
  SplitterChangeEventDetails,
  SplitterChangeReason,
  SplitterOrientation,
  SplitterSize,
  SplitterValue,
} from '@hamur/ui-core'
import { optionKeys } from '@hamur/ui-core/primitive/index'
import type { AnyInstance } from '@hamur/ui-core/primitive/index'
import { getSplitterFallbackShare, splitterPrimitive, splitterTags } from '@hamur/ui-dom/splitter'
import type { SplitterApi, SplitterFallbackPanel } from '@hamur/ui-dom/splitter'
import type { PartProps } from '../internals/Element'
import { useDirection } from '../internals/direction'
import { createParts, pick } from '../internals/primitive'
import type { RootCapability } from '../internals/primitive'

/** The Panels a Root renders, which give the share of those without a size. */
interface PanelRegistry {
  instance: AnyInstance | undefined
  register(panel: SplitterFallbackPanel): () => void
  /** Gives the instance the share of the Panels registered so far, before a Panel evaluates. */
  refresh(): void
}

const byOptions = new WeakMap<object, PanelRegistry>()
const byInstance = new WeakMap<AnyInstance, PanelRegistry>()

export const panelRegistryOf = (instance: AnyInstance) => byInstance.get(instance)!

const splitterRoot: RootCapability = (instance, options, props) => {
  const direction = useDirection()
  const api = instance.api as SplitterApi
  const write = () => untrack(() => api.setRtl(direction() === 'rtl'))
  write()
  createRenderEffect(direction, write, { defer: true })
  const registry = byOptions.get(options)!
  registry.instance = instance
  byInstance.set(instance, registry)
  return { props }
}

export const splitterParts = createParts(splitterPrimitive, splitterTags, splitterRoot)

const commit = (update: () => void) => {
  update()
  flush()
}

/**
 * Groups the panels and separators of a resizable layout. A flex container on its axis, with no
 * role.
 * Renders a `<div>` element.
 *
 * Documentation: [Base UI Splitter](https://base-ui.com/react/components/splitter)
 */
export function SplitterRoot(props: SplitterRootProps): JSX.Element {
  const [panels, setPanels] = createSignal<readonly SplitterFallbackPanel[]>([], {
    ownedWrite: true,
  })
  // A server render writes no signal; its Panels are read after all of them registered. The client
  // keeps the same list for `refresh`: reading `panels` right after its Panels wrote it makes the
  // reader render again once the markup it hydrated is claimed.
  const listed: SplitterFallbackPanel[] = []
  const shareOf = (list: readonly SplitterFallbackPanel[]) =>
    getSplitterFallbackShare(list, props.value, props.defaultValue)
  const share = () => shareOf(isServer ? listed : panels())
  const options = merge(props, {
    get fallbackShare() {
      return share()
    },
    flush: commit,
  })
  const registry: PanelRegistry = {
    instance: undefined,
    register(panel) {
      if (isServer) {
        listed.push(panel)
        return () => {}
      }
      listed.push(panel)
      setPanels([...listed])
      return () => {
        listed.splice(listed.indexOf(panel), 1)
        setPanels([...listed])
      }
    },
    refresh() {
      const { instance } = registry
      if (!instance) return
      untrack(() => {
        const fallbackShare = shareOf(listed)
        if (instance.options.fallbackShare !== fallbackShare) {
          instance.update(
            pick(merge(options, { fallbackShare }), optionKeys(splitterPrimitive)) as never,
          )
        }
      })
    },
  }
  byOptions.set(options, registry)
  return createComponent(splitterParts.Root, options as never)
}

export interface SplitterRootState {
  /**
   * The layout axis.
   */
  orientation: SplitterOrientation
  /**
   * Whether a Separator is dragged.
   */
  dragging: boolean
  /**
   * Whether the splitter is disabled.
   */
  disabled: boolean
}

export interface SplitterRootActions {
  /** Sets a panel's size, in percent or with a unit, reason `imperative-action`. */
  resize(panel: string, size: SplitterSize): void
  /** Collapses a collapsible panel to its `collapsedSize`. */
  collapse(panel: string): void
  /** Restores a collapsed panel to its size before collapsing. */
  expand(panel: string): void
  /** Returns to `defaultValue` and the Panels' `defaultSize`. */
  reset(): void
}

export interface SplitterRootProps
  extends
    PartProps<SplitterRootState>,
    Omit<JSX.HTMLAttributes<HTMLDivElement>, 'class' | 'style' | 'ref' | 'children'> {
  /**
   * Each Panel's size in percent, keyed by the Panel's `value`. Use when controlled.
   */
  value?: SplitterValue | undefined
  /**
   * Each Panel's size in percent when the component is initially rendered, keyed by the Panel's
   * `value`. Use when uncontrolled.
   */
  defaultValue?: SplitterValue | undefined
  /**
   * Event handler called when the layout changes, on every move while dragging.
   * `eventDetails.getSizeInPixels(panel)` gives a panel's size in px.
   */
  onValueChange?:
    | ((value: SplitterValue, eventDetails: SplitterRootChangeEventDetails) => void)
    | undefined
  /**
   * Event handler called when a change is committed: on pointer release, each key press, a
   * double-click and `actionsRef`.
   */
  onValueCommitted?:
    | ((value: SplitterValue, eventDetails: SplitterRootChangeEventDetails) => void)
    | undefined
  /**
   * The layout axis.
   * @default 'horizontal'
   */
  orientation?: SplitterOrientation | undefined
  /**
   * Whether every Separator is static. `actionsRef` still works.
   * @default false
   */
  disabled?: boolean | undefined
  /**
   * How far an arrow key moves a Separator: a number in percent, or a string with a unit.
   * @default 1
   */
  step?: SplitterSize | undefined
  /**
   * How far Shift+Arrow, Page Up and Page Down move a Separator, in percent or with a unit.
   * @default 10
   */
  largeStep?: SplitterSize | undefined
  /**
   * The locale of the default `aria-valuetext`. Defaults to the runtime's.
   */
  locale?: Intl.LocalesArgument | undefined
  /**
   * A ref to imperative actions: `resize(panel, size)`, `collapse(panel)`, `expand(panel)` and
   * `reset()`.
   */
  actionsRef?: { current: SplitterRootActions | null } | undefined
}

export type SplitterRootChangeEventReason = SplitterChangeReason
export type SplitterRootChangeEventDetails = SplitterChangeEventDetails

export namespace SplitterRoot {
  export type State = SplitterRootState
  export type Props = SplitterRootProps
  export type Actions = SplitterRootActions
  export type ChangeEventReason = SplitterRootChangeEventReason
  export type ChangeEventDetails = SplitterRootChangeEventDetails
}
