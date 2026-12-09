import {
  DestroyRef,
  ElementRef,
  computed,
  effect,
  inject,
  isSignal,
  untracked,
} from '@angular/core'
import type { Signal } from '@angular/core'
import { getStateAttributes } from '@hamur/ui-core'
import type { Props, StateAttributesMapping } from '@hamur/ui-core'
import { useHostProps } from '../internals/hostProps'

/** A value, or a function that returns it (a signal reads inside the function are tracked). */
export type MaybeGetter<T> = T | (() => T)

export type UseRenderRef<ElementType extends Element> =
  | { current: ElementType | null }
  | ((element: ElementType | null) => void)

export interface UseRenderParameters<State, RenderedElementType extends HTMLElement = HTMLElement> {
  /**
   * The element to apply the props and the state attributes to. Defaults to the host element of
   * the directive or component `useRender` is called in.
   */
  element?: RenderedElementType | ElementRef<RenderedElementType> | undefined
  /**
   * The ref to apply to the element: called with the element, and with `null` when the directive is
   * destroyed. A function, a `{ current }` object, or a list of them; pass a signal of those when
   * they can change (a function is always taken as a ref callback, not as a getter).
   */
  ref?:
    | UseRenderRef<RenderedElementType>
    | UseRenderRef<RenderedElementType>[]
    | Signal<UseRenderRef<RenderedElementType> | UseRenderRef<RenderedElementType>[] | undefined>
    | undefined
  /**
   * The state of the component. State properties are automatically converted to `data-*`
   * attributes.
   */
  state?: MaybeGetter<State | undefined> | undefined
  /**
   * Custom mapping for converting state properties to `data-*` attributes.
   * @example
   * { isActive: (value) => (value ? { 'data-is-active': '' } : null) }
   */
  stateAttributesMapping?: MaybeGetter<StateAttributesMapping<State> | undefined> | undefined
  /**
   * Props to be applied to the element. They are merged with the attributes the consumer wrote on
   * the element: event handlers are merged, `className` strings and `style` properties are joined,
   * while other external props overwrite the internal ones.
   */
  props?: MaybeGetter<Props | undefined> | undefined
  /**
   * If `false`, nothing is applied (what was applied is removed) and the returned element is
   * `null`. This is useful for rendering a component conditionally.
   * @default true
   */
  enabled?: MaybeGetter<boolean | undefined> | undefined
}

export type UseRenderReturnValue<RenderedElementType extends HTMLElement = HTMLElement> =
  Signal<RenderedElementType | null>

const resolve = <T>(value: MaybeGetter<T>): T =>
  typeof value === 'function' ? (value as () => T)() : value

/**
 * Applies a part's props and state attributes to an element, like upstream's `useRender` renders
 * them. Call it from the constructor of a directive: it writes to the host element, since a
 * directive cannot replace it (there are no `render` and `defaultTagName`; write the element in
 * the template). Returns a signal holding the element, or `null` while `enabled` is false.
 *
 * @public
 */
export function useRender<
  State extends Record<string, any>,
  RenderedElementType extends HTMLElement,
>(
  params: UseRenderParameters<State, RenderedElementType> = {},
): UseRenderReturnValue<RenderedElementType> {
  const target = params.element ?? inject<ElementRef<RenderedElementType>>(ElementRef)
  const element = target instanceof ElementRef ? target.nativeElement : target
  const enabled = computed(() => resolve(params.enabled) !== false)

  useHostProps({
    element,
    state: () => ({}),
    // The state attributes are merged here, not by `useHostProps`, so the mapping can be an input.
    props: () =>
      enabled()
        ? [
            getStateAttributes(resolve(params.state) ?? {}, resolve(params.stateAttributesMapping)),
            resolve(params.props) ?? {},
          ]
        : [],
  })

  const refs: UseRenderRef<RenderedElementType>[] = []
  const callRefs = (value: RenderedElementType | null) => {
    for (const ref of refs) {
      if (typeof ref === 'function') {
        ref(value)
      } else {
        ref.current = value
      }
    }
  }
  effect(() => {
    const ref = params.ref
    const next = enabled() ? (isSignal(ref) ? ref() : ref) : undefined
    untracked(() => {
      callRefs(null)
      refs.length = 0
      if (next) {
        refs.push(...(Array.isArray(next) ? next : [next]))
        callRefs(element)
      }
    })
  })
  inject(DestroyRef).onDestroy(() => callRefs(null))

  return computed(() => (enabled() ? element : null))
}

export interface UseRenderState {}

export namespace useRender {
  export type State = UseRenderState
  export type Ref<ElementType extends Element> = UseRenderRef<ElementType>
  export type Parameters<
    TState,
    RenderedElementType extends HTMLElement = HTMLElement,
  > = UseRenderParameters<TState, RenderedElementType>
  export type ReturnValue<RenderedElementType extends HTMLElement = HTMLElement> =
    UseRenderReturnValue<RenderedElementType>
}
