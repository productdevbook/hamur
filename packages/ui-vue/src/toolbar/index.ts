import { cloneVNode, onScopeDispose, provide, shallowRef } from 'vue'
import type { VNode } from 'vue'
import type {
  SeparatorState,
  ToolbarItemMetadata,
  ToolbarOrientation,
  ToolbarState,
} from '@hamur/ui-core'
import { rovingCompositeRoot } from '@hamur/ui-dom/roving-focus'
import { isToolbarItemDisabled, toolbarPrimitive, toolbarTags } from '@hamur/ui-dom/toolbar'
import type { ToolbarApi } from '@hamur/ui-dom/toolbar'
import { CompositeRootKey } from '../composite'
import { useDirection } from '../direction'
import { useBaseUiId } from '../internals'
import { createParts, useOption } from '../primitive'
import type { PartLife, RootCapability } from '../primitive'
import { ToolbarGroupKey, ToolbarRootKey, useToolbarGroupContext } from './context'

export {
  ToolbarGroupKey,
  ToolbarRootKey,
  useToolbarGroupContext,
  useToolbarRootContext,
} from './context'
export type { ToolbarGroupContextValue, ToolbarRootContextValue } from './context'

export type ToolbarRootItemMetadata = ToolbarItemMetadata
export type ToolbarRootOrientation = ToolbarOrientation
export type ToolbarRootState = ToolbarState
export type ToolbarGroupState = ToolbarState

export interface ToolbarButtonState extends ToolbarState {
  /** Whether the component remains focusable when disabled. */
  focusable: boolean
}
export interface ToolbarInputState extends ToolbarState {
  /** Whether the component remains focusable when disabled. */
  focusable: boolean
}
export interface ToolbarLinkState {
  /** The component orientation. */
  orientation: ToolbarOrientation
}
export type ToolbarSeparatorState = SeparatorState

const selectFlags = (
  _: unknown,
  options: { disabled?: boolean; orientation: ToolbarOrientation },
) => ({ disabled: Boolean(options.disabled), orientation: options.orientation })

const selectDisabled = (_: unknown, options: { disabled?: boolean }) => Boolean(options.disabled)

/**
 * The direction, and what the components inside a Toolbar read: its disabled state and
 * orientation, and its roving focus as the composite root. Items bind once the page has them, so
 * the root binds after its children.
 */
const toolbarRoot: RootCapability = {
  props: {},
  late: true,
  setup(instance) {
    const direction = useDirection()
    const api = instance.api as ToolbarApi
    const { roving } = api
    const flags = useOption(instance, selectFlags)
    const index = shallowRef(roving.highlightedIndex)
    onScopeDispose(roving.subscribe(() => (index.value = roving.highlightedIndex)))
    provide(ToolbarRootKey, {
      get disabled() {
        return flags.value.disabled
      },
      get orientation() {
        return flags.value.orientation
      },
    })
    provide(CompositeRootKey, {
      ...rovingCompositeRoot(roving, 0),
      get highlightedIndex() {
        return index.value
      },
    })
    return {
      attrs(rest) {
        api.setRtl(direction.value === 'rtl')
        return rest
      },
      after: () => [],
    }
  },
}

const groupLife: PartLife = (instance, props) => {
  const toolbarDisabled = useOption(instance, selectDisabled)
  provide(ToolbarGroupKey, {
    get disabled() {
      return toolbarDisabled.value || Boolean(props.disabled)
    },
  })
}

/**
 * An item's `key` and its Toolbar.Group's disabled state are the renderer's. A `render` element
 * gets `disabled`, so the component it renders derives its own disabled state.
 */
const itemLife =
  (forwardsDisabled: boolean): PartLife =>
  (instance, props, _attrs, element, expose) => {
    const toolbarDisabled = useOption(instance, selectDisabled)
    const group = useToolbarGroupContext()
    const key = useBaseUiId().value
    expose?.({
      rootRef: {
        get current() {
          return (element() as HTMLElement | undefined) ?? null
        },
      },
    })
    const disabled = () =>
      isToolbarItemDisabled(undefined, { disabled: toolbarDisabled.value } as never, {
        groupDisabled: group?.disabled,
        disabled: props.disabled as boolean | undefined,
      })
    return {
      props: new Proxy(props, {
        get(target, name, receiver) {
          if (name === 'partKey') return key
          if (name === 'groupDisabled') return group?.disabled
          const value = Reflect.get(target, name, receiver)
          if (name !== 'render' || !forwardsDisabled || !value || !disabled()) return value
          return typeof value === 'function'
            ? (own: Record<string, unknown>, state: unknown) =>
                value({ ...own, disabled: true }, state)
            : cloneVNode(value as VNode, { disabled: true })
        },
      }),
    }
  }

const button = itemLife(true)
const input = itemLife(false)
const link = itemLife(false)

const parts = createParts(toolbarPrimitive, toolbarTags, toolbarRoot, {
  group: groupLife,
  button,
  input,
  link,
})

/**
 * A container for grouping a set of controls, such as buttons, toggle groups, or menus.
 * Renders a `<div>` element.
 */
export const ToolbarRoot = parts.Root

/** Groups several toolbar items or toggles. Renders a `<div>` element. */
export const ToolbarGroup = parts.Group

/**
 * A button that can be used as-is or as a trigger for other components.
 * Renders a `<button>` element.
 */
export const ToolbarButton = parts.Button

/**
 * A native input element that integrates with Toolbar keyboard navigation.
 * Renders an `<input>` element.
 */
export const ToolbarInput = parts.Input

/** A link component. Renders an `<a>` element. */
export const ToolbarLink = parts.Link

/** A separator element accessible to screen readers. Renders a `<div>` element. */
export const ToolbarSeparator = parts.Separator

export const ToolbarRootDataAttributes = {
  /** Present when the toolbar is disabled. */
  disabled: 'data-disabled',
  /** Indicates the orientation of the toolbar. */
  orientation: 'data-orientation',
} as const
export const ToolbarGroupDataAttributes = ToolbarRootDataAttributes
export const ToolbarButtonDataAttributes = {
  ...ToolbarRootDataAttributes,
  /** Present when the button remains focusable when disabled. */
  focusable: 'data-focusable',
} as const
export const ToolbarInputDataAttributes = ToolbarButtonDataAttributes
export const ToolbarLinkDataAttributes = {
  /** Indicates the orientation of the toolbar. */
  orientation: 'data-orientation',
} as const
export const ToolbarSeparatorDataAttributes = {
  /** Indicates the orientation of the separator. */
  orientation: 'data-orientation',
} as const

export const Toolbar = {
  Root: ToolbarRoot,
  Group: ToolbarGroup,
  Button: ToolbarButton,
  Link: ToolbarLink,
  Input: ToolbarInput,
  Separator: ToolbarSeparator,
}
