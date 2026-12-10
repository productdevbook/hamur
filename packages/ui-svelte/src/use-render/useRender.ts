import type { StateAttributesMapping } from '@hamur/ui-core'
import RenderElement from '../internals/Element.svelte'
import type { RenderSnippet } from '../internals/Element.svelte'

/** A callback ref or a `{ current }` object, as upstream's `React.Ref`. */
export type UseRenderRef<ElementType extends Element = Element> =
  | ((element: ElementType | null) => void)
  | { current: ElementType | null }

export interface UseRenderParameters<
  State,
  RenderedElementType extends Element,
  Enabled extends boolean | undefined,
> {
  /**
   * A snippet that renders the element, receiving the merged props and the state:
   * `{#snippet render(props, state)}<button {...props}></button>{/snippet}`.
   */
  render?: RenderSnippet<State & Record<string, any>> | undefined
  /**
   * The ref to apply to the rendered element: a callback, a `{ current }` object or a list of them.
   */
  ref?: UseRenderRef<RenderedElementType> | UseRenderRef<RenderedElementType>[] | undefined
  /**
   * The state of the component, passed as the second argument to the `render` snippet.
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
   * Props to be spread on the rendered element, with Svelte's names (`class`, `onclick`).
   * They are merged with the internal props of the component, so that event handlers
   * are merged, `class` strings and `style` properties are joined, while other external props overwrite the
   * internal ones.
   */
  props?: Record<string, unknown> | undefined
  /**
   * If `false`, the hook skips its internal logic and returns `null`. It is read when the hook is called.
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

/** The props of the element component that `useRender` returns. */
export interface UseRenderElementProps<State> {
  tag: string
  state: State | undefined
  mapping: StateAttributesMapping<State> | undefined
  attrs: Record<string, unknown> | undefined
  render: RenderSnippet<State & Record<string, any>> | undefined
  refs: ((element: any) => void)[]
}

/**
 * What `useRender` returns: a component and its props. Svelte has no element values, so render it
 * with `<element.component {...element.props} />`.
 */
export interface UseRenderElement<State = Record<string, unknown>> {
  component: typeof RenderElement
  props: UseRenderElementProps<State>
}

export type UseRenderReturnValue<
  Enabled extends boolean | undefined,
  State = Record<string, unknown>,
> = Enabled extends false ? null : UseRenderElement<State>

function toRefCallback(ref: UseRenderRef<any>): (element: any) => void {
  return typeof ref === 'function'
    ? ref
    : (element) => {
        ref.current = element
      }
}

/**
 * Renders a Base UI element.
 *
 * Call it during component setup. The returned props read `params` lazily, so an object whose
 * fields are getters (or `$props()`-derived values) keeps the element up to date.
 *
 * @public
 */
export function useRender<
  State extends Record<string, unknown>,
  RenderedElementType extends Element,
  Enabled extends boolean | undefined = undefined,
>(
  params: UseRenderParameters<State, RenderedElementType, Enabled>,
): UseRenderReturnValue<Enabled, State> {
  if (params.enabled === false) {
    return null as UseRenderReturnValue<Enabled, State>
  }
  const element: UseRenderElement<State> = {
    component: RenderElement,
    props: {
      get tag() {
        return params.defaultTagName ?? 'div'
      },
      get state() {
        return params.state
      },
      get mapping() {
        return params.stateAttributesMapping
      },
      get attrs() {
        return params.props
      },
      get render() {
        return params.render
      },
      get refs() {
        const { ref } = params
        return (Array.isArray(ref) ? ref : ref ? [ref] : []).map(toRefCallback)
      },
    },
  }
  return element as UseRenderReturnValue<Enabled, State>
}

export namespace useRender {
  export type State = Record<string, never>
  export type RenderProp<TState = Record<string, unknown>> = RenderSnippet<TState>
  export type Parameters<
    TState,
    RenderedElementType extends Element,
    Enabled extends boolean | undefined,
  > = UseRenderParameters<TState, RenderedElementType, Enabled>
  export type ReturnValue<Enabled extends boolean | undefined> = UseRenderReturnValue<Enabled>
}
