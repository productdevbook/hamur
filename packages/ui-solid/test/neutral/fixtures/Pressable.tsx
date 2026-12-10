import { createContext, createMemo, createSignal, untrack, useContext } from 'solid-js'
import type { JSX } from '@solidjs/web'
import { Portal as SolidPortal } from '@solidjs/web'

/**
 * A hand-made Solid component in the shape the ports take (02-adapters, Solid): controlled and
 * uncontrolled state, a context of getters, a `ref` array, a chained handler, `class` and
 * `className` as a function of state, function children and a `render` function `(props, state)`. The neutral
 * layer's own tests (`layer.test.tsx`) render it from neutral JSX; it is no Base UI part.
 */
export interface PressableState {
  readonly pressed: boolean
}

interface PressableContextValue {
  readonly pressed: boolean
}

const PressableContext = createContext<PressableContextValue | null>(null)

function usePressableContext() {
  const context = useContext(PressableContext)
  if (context === null) {
    throw new Error(
      'Base UI test: PressableContext is missing. Pressable parts must be placed within <Pressable.Root>.',
    )
  }
  return context
}

export interface PressableRootProps {
  pressed?: boolean
  defaultPressed?: boolean
  onPressedChange?: (pressed: boolean, event: Event) => void
  onClick?: (event: MouseEvent) => void
  class?: string
  className?: (state: PressableState) => string | undefined
  ref?: ((element: HTMLElement) => void) | undefined
  render?: (props: Record<string, any>, state: PressableState) => JSX.Element
  children?: JSX.Element | ((state: PressableState) => JSX.Element)
  [name: `data-${string}`]: unknown
}

/** The part's own ref, which marks its element. */
function internalRef(element: HTMLElement) {
  element.setAttribute('data-internal-ref', '')
}

function Root(props: PressableRootProps) {
  const [uncontrolled, setUncontrolled] = createSignal(untrack(() => props.defaultPressed ?? false))
  const pressed = createMemo(() => (props.pressed !== undefined ? props.pressed : uncontrolled()))
  const state: PressableState = {
    get pressed() {
      return pressed()
    },
  }
  const elementProps = {
    get ref() {
      return [internalRef, props.ref]
    },
    get class() {
      const fromState = typeof props.className === 'function' ? props.className(state) : undefined
      return [props.class, fromState].filter(Boolean).join(' ') || undefined
    },
    get 'aria-pressed'() {
      return pressed() ? 'true' : 'false'
    },
    get 'data-pressed'() {
      return pressed() ? '' : undefined
    },
    get 'data-testid'() {
      return props['data-testid' as keyof PressableRootProps] as string | undefined
    },
    onClick(event: MouseEvent) {
      props.onClick?.(event)
      const next = !pressed()
      props.onPressedChange?.(next, event)
      if (props.pressed === undefined) {
        setUncontrolled(next)
      }
    },
    get children() {
      const children = props.children
      return typeof children === 'function' ? children(state) : children
    },
  }
  return (
    <PressableContext value={state}>
      {props.render ? (
        props.render(elementProps, state)
      ) : (
        <button type="button" {...elementProps} />
      )}
    </PressableContext>
  )
}

function Indicator(props: { children?: JSX.Element }) {
  const context = usePressableContext()
  return <span data-indicator={context.pressed ? 'on' : 'off'}>{props.children}</span>
}

function Portal(props: { container?: HTMLElement; children?: JSX.Element }) {
  return <SolidPortal mount={props.container}>{props.children}</SolidPortal>
}

export const Pressable = { Root, Indicator, Portal }
