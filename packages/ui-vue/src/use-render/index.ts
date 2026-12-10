import type { IntrinsicElementAttributes, Ref, VNode, VNodeChild } from 'vue'
import type { Props, StateAttributesMapping } from '@hamur/ui-core'
import { renderElement } from '../useRender'
import type { RenderProp as ElementRenderProp } from '../useRender'

type RefTarget<ElementType> =
  | ((element: ElementType | null) => void)
  | Ref<ElementType | null | undefined>
  | null
  | undefined

function setRef(target: NonNullable<RefTarget<any>>, element: unknown) {
  if (typeof target === 'function') {
    target(element)
  } else {
    target.value = element
  }
}

/** One callback for a list of refs: each is called with the element, or with `null` on unmount. */
function composeRefs(
  refs: RefTarget<any> | RefTarget<any>[],
): ((element: any) => void) | undefined {
  const list = (Array.isArray(refs) ? refs : [refs]).filter(
    (target): target is NonNullable<RefTarget<any>> => target != null,
  )
  if (list.length === 0) {
    return undefined
  }
  if (list.length === 1 && typeof list[0] === 'function') {
    return list[0]
  }
  return (element) => {
    for (const target of list) {
      setRef(target, element)
    }
  }
}

/**
 * Renders a Base UI element: a `<div>` (or `defaultTagName`, or `render`) with the data attributes
 * of `state`, the merged `props` and the `ref`. Returns `null` when `enabled` is `false`.
 *
 * Call it in a render function (or a function component), where the values it reads are tracked,
 * as upstream calls the hook while a component renders. The result is a `VNode` to return from
 * the render function, or to place among the children of another.
 *
 * @public
 */
export function useRender<
  State extends Record<string, any>,
  RenderedElementType extends Element,
  Enabled extends boolean | undefined = undefined,
>(
  params: useRender.Parameters<State, RenderedElementType, Enabled>,
): useRender.ReturnValue<Enabled> {
  if (params.enabled === false) {
    return null as useRender.ReturnValue<Enabled>
  }
  return renderElement(params.defaultTagName ?? 'div', {
    state: params.state,
    attrs: params.props ?? {},
    render: params.render,
    mapping: params.stateAttributesMapping,
    ref: composeRefs(params.ref),
    children: params.children,
  }) as useRender.ReturnValue<Enabled>
}

export type UseRenderRenderProp<State = Record<string, unknown>> = ElementRenderProp<State>

export type UseRenderElementProps<ElementType extends keyof IntrinsicElementAttributes> =
  IntrinsicElementAttributes[ElementType]

export interface UseRenderParameters<
  State,
  RenderedElementType extends Element,
  Enabled extends boolean | undefined,
> {
  /**
   * A VNode, or a function that returns one, to override the default element. The function gets
   * the props to spread on the element (`class`, `style`, `onClick`, ...) and the state.
   */
  render?: UseRenderRenderProp<State> | undefined
  /**
   * The ref to apply to the rendered element: a callback, a ref (`Ref<Element | null>`) or a
   * list of them.
   */
  ref?: RefTarget<RenderedElementType> | RefTarget<RenderedElementType>[] | undefined
  /**
   * The state of the component, passed as the second argument to the `render` callback.
   * State properties are automatically converted to data-* attributes.
   */
  state?: State | undefined
  /**
   * Custom mapping for converting state properties to data-* attributes.
   * @example
   * { isActive: (value) => (value ? { 'data-is-active': '' } : null) }
   */
  stateAttributesMapping?: StateAttributesMapping<State> | undefined
  /**
   * Props to be spread on the rendered element, written as for `h()` (`class`, `style`,
   * `onClick`). They are merged with the internal props of the component, so that event handlers
   * are merged, `class` strings and `style` properties are joined, while other external props
   * overwrite the internal ones. `className` (a string or a function of the state) is read too.
   */
  props?: Props | undefined
  /**
   * The children of the rendered element. Upstream passes them as `props.children`; `h()` takes
   * them apart from the props, so they are a parameter here.
   */
  children?: VNodeChild | (() => VNodeChild) | undefined
  /**
   * If `false`, the hook will skip most of its internal logic and return `null`.
   * This is useful for rendering a component conditionally.
   * @default true
   */
  enabled?: Enabled | undefined
  /**
   * The default tag name to use for the rendered element when `render` is not provided.
   * @default 'div'
   */
  defaultTagName?: string | undefined
}

export type UseRenderReturnValue<Enabled extends boolean | undefined> = Enabled extends false
  ? null
  : VNode

export interface UseRenderState {}

export namespace useRender {
  export type State = UseRenderState
  export type RenderProp<TState = Record<string, unknown>> = UseRenderRenderProp<TState>

  export type ElementProps<ElementType extends keyof IntrinsicElementAttributes> =
    UseRenderElementProps<ElementType>

  export type Parameters<
    TState,
    RenderedElementType extends Element,
    Enabled extends boolean | undefined,
  > = UseRenderParameters<TState, RenderedElementType, Enabled>

  export type ReturnValue<Enabled extends boolean | undefined> = UseRenderReturnValue<Enabled>
}
