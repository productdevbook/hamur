import { Fragment, camelize, isVNode } from 'vue'
import type { VNode, VNodeChild } from 'vue'
import type {
  SplitterChangeEventDetails,
  SplitterChangeReason,
  SplitterOrientation,
  SplitterSize,
} from '@hamur/ui-core'
import { getSplitterFallbackShare, splitterPrimitive, splitterTags } from '@hamur/ui-dom/splitter'
import type { SplitterApi, SplitterFallbackPanel } from '@hamur/ui-dom/splitter'
import { useDirection } from '../direction'
import { useBaseUiId } from '../internals'
import { labelledLife } from '../labelledLife'
import { createParts } from '../primitive'
import type { PartLife, RootCapability, WithProps } from '../primitive'
import { withoutAttrs } from '../primitive-form'

export interface SplitterRootState {
  /** The layout axis. */
  orientation: SplitterOrientation
  /** Whether a Separator is being dragged. */
  dragging: boolean
  /** Whether the Separators are static. */
  disabled: boolean
}
export interface SplitterPanelState {
  /** The panel's size in percent of the space the panels share. */
  size: number
  /** Whether the panel is collapsible and at its `collapsedSize`. */
  collapsed: boolean
  /** Whether the panel neither gives nor takes space. */
  disabled: boolean
  /** The layout axis. */
  orientation: SplitterOrientation
}
export interface SplitterSeparatorState {
  /** The orientation of the line: across the layout axis. */
  orientation: SplitterOrientation
  /** Whether this Separator is being dragged. */
  dragging: boolean
  /** Whether the Separator is static. */
  disabled: boolean
  /** Whether the primary panel is at the smallest size it can reach. */
  atMin: boolean
  /** Whether the primary panel is at the largest size it can reach. */
  atMax: boolean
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

export type SplitterRootChangeEventReason = SplitterChangeReason
export type SplitterRootChangeEventDetails = SplitterChangeEventDetails

export const SplitterRootDataAttributes = {
  orientation: 'data-orientation',
  dragging: 'data-dragging',
  disabled: 'data-disabled',
} as const
export const SplitterPanelDataAttributes = {
  orientation: 'data-orientation',
  collapsed: 'data-collapsed',
  disabled: 'data-disabled',
} as const
export const SplitterSeparatorDataAttributes = {
  orientation: 'data-orientation',
  dragging: 'data-dragging',
  disabled: 'data-disabled',
  atMin: 'data-at-min',
  atMax: 'data-at-max',
} as const

const shares = new WeakMap<object, { value: number }>()

/** The Panels among `children`, through fragments, with the props the server sizes them by. */
function collectPanels(children: VNodeChild, into: SplitterFallbackPanel[] = []) {
  if (Array.isArray(children)) {
    for (const child of children) collectPanels(child as VNodeChild, into)
  } else if (isVNode(children)) {
    if (children.type === SplitterPanel) {
      const props: Record<string, unknown> = {}
      for (const [key, value] of Object.entries(children.props ?? {})) props[camelize(key)] = value
      into.push(props as SplitterFallbackPanel)
    } else if (children.type === Fragment) {
      collectPanels(children.children as VNodeChild, into)
    }
  }
  return into
}

/**
 * The roving direction, and the share of space a Panel without a size takes before the first
 * layout, from the Panels among the Root's children: the server and the first client render size
 * every Panel from the props alone.
 */
const root: RootCapability = {
  props: {},
  before(props) {
    const share = { value: 0 }
    shares.set(props, share)
    return () => ({ fallbackShare: share.value })
  },
  setup(instance, props, _attrs, _expose, sync) {
    const direction = useDirection()
    const share = shares.get(props)!
    return {
      attrs(rest) {
        ;(instance.api as SplitterApi).setRtl(direction.value === 'rtl')
        return rest
      },
      after: () => [],
      wrap: (children) => (slot) => {
        const nodes = children?.(slot) ?? []
        const next = getSplitterFallbackShare(
          collectPanels(nodes),
          props.value as never,
          props.defaultValue as never,
        )
        if (next !== share.value) {
          share.value = next
          sync?.()
        }
        return nodes as VNode[]
      },
    }
  },
}

/** A Panel's key (its `value` or a generated one), element id and name. */
const panelLife: PartLife = Object.assign(
  ((instance, props, attrs, element, expose) => {
    const generated = useBaseUiId().value
    const id = useBaseUiId(() => props.id as string | undefined)
    const named = labelledLife()(instance, props, attrs, element, expose)!
    return {
      attrs: withoutAttrs(named.attrs!, [], {
        get id() {
          return id.value
        },
      }),
      props: new Proxy(named.props!, {
        get: (target, name, receiver) =>
          name === 'partKey' ? (props.value ?? generated) : Reflect.get(target, name, receiver),
      }),
    }
  }) as PartLife,
  { props: { id: String } },
)

/** A Separator's key and name. */
const separatorLife: PartLife = (instance, props, attrs, element, expose) => {
  const key = useBaseUiId().value
  const named = labelledLife()(instance, props, attrs, element, expose)!
  return {
    attrs: named.attrs,
    props: new Proxy(named.props!, {
      get: (target, name, receiver) =>
        name === 'partKey' ? key : Reflect.get(target, name, receiver),
    }),
  }
}

const parts = createParts(splitterPrimitive, splitterTags, root, {
  panel: panelLife,
  separator: separatorLife,
})

/**
 * Groups the panels and the separators between them: a flex container on the layout axis.
 * Renders a `<div>` element.
 */
export const SplitterRoot: WithProps<
  typeof parts.Root,
  {
    onValueChange?:
      | ((value: Record<string, number>, eventDetails: SplitterChangeEventDetails) => void)
      | undefined
  }
> = parts.Root

/**
 * A pane of the layout, sized by the Root's value.
 * Renders a `<div>` element.
 */
export const SplitterPanel = parts.Panel

/**
 * The line between two panels that resizes them: a focusable separator from the server on, with
 * the values of the panel before it until the panels around it are known.
 * Renders a `<div>` element.
 */
export const SplitterSeparator = parts.Separator

export const Splitter = {
  Root: SplitterRoot,
  Panel: SplitterPanel,
  Separator: SplitterSeparator,
}
