import { merge, untrack } from 'solid-js'
import type { JSX } from '@solidjs/web'
import type { Props, StateAttributesMapping } from '@hamur/ui-core'
import { Element } from '../internals/Element'
import type { RenderProp as ElementRenderProp } from '../internals/Element'
import type { RefInput } from '../internals/refs'

/**
 * Renders a Base UI element: a `<div>` (or `defaultTagName`, or `render`) with the data attributes
 * of `state`, the merged `props` and the `ref`. Returns `null` when `enabled` is `false`.
 *
 * Call it in a component (or wherever the result is placed): Solid reads the parameters where the
 * element uses them, so a getter (`get state() { ... }`) or a signal read in `props` makes the
 * element follow it, as the parameters of a React hook follow the next render.
 *
 * @public
 */
export function useRender<
  State extends Record<string, any>,
  RenderedElementType extends HTMLElement,
  Enabled extends boolean | undefined = undefined,
>(
  params: useRender.Parameters<State, RenderedElementType, Enabled>,
): useRender.ReturnValue<Enabled> {
  // `enabled` and `props` are read once, as the hook reads them for one render.
  if (untrack(() => params.enabled) === false) {
    return null as useRender.ReturnValue<Enabled>
  }

  // A string `className` is a class, a function of the state is the part's `className`.
  const props = untrack(() => params.props) ?? {}
  const className = () => props.className
  const part = merge(props, {
    get class() {
      const value = className() ?? props.class
      return typeof value === 'string' ? value : undefined
    },
    get className() {
      const value = className()
      return typeof value === 'function' ? (value as (state: State) => string) : undefined
    },
    get render() {
      return params.render
    },
    get ref() {
      return params.ref
    },
    get children() {
      return params.children ?? props.children
    },
  })

  return (
    <Element
      tag={params.defaultTagName ?? 'div'}
      state={params.state ?? ({} as State)}
      mapping={params.stateAttributesMapping}
      part={part}
    />
  ) as useRender.ReturnValue<Enabled>
}

export type UseRenderRenderProp<State = Record<string, unknown>> = ElementRenderProp<State>

export type UseRenderElementProps<ElementType extends keyof JSX.IntrinsicElements> =
  JSX.IntrinsicElements[ElementType]

export interface UseRenderParameters<
  State,
  RenderedElementType extends HTMLElement,
  Enabled extends boolean | undefined,
> {
  /**
   * A function that returns the element to override the default one. It gets the props to spread
   * on the element (`class`, `style`, `onClick`, ...) and the state.
   */
  render?: UseRenderRenderProp<State> | undefined
  /**
   * The ref to apply to the rendered element: a callback, a `{ current }` object or a list of them.
   */
  ref?: RefInput<RenderedElementType>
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
   * Props to be spread on the rendered element. They are merged with the internal props of the
   * component, so that event handlers are merged, `class` strings and `style` properties are
   * joined, while other external props overwrite the internal ones. `className` (a string or a
   * function of the state) is read too.
   */
  props?: Props | undefined
  /**
   * The children of the rendered element. Upstream passes them as `props.children`.
   */
  children?: JSX.Element | undefined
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
  : JSX.Element

export interface UseRenderState {}

export namespace useRender {
  export type State = UseRenderState
  export type RenderProp<TState = Record<string, unknown>> = UseRenderRenderProp<TState>

  export type ElementProps<ElementType extends keyof JSX.IntrinsicElements> =
    UseRenderElementProps<ElementType>

  export type Parameters<
    TState,
    RenderedElementType extends HTMLElement,
    Enabled extends boolean | undefined,
  > = UseRenderParameters<TState, RenderedElementType, Enabled>

  export type ReturnValue<Enabled extends boolean | undefined> = UseRenderReturnValue<Enabled>
}
