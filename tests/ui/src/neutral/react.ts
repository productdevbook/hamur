/** The slice of `react` that the upstream tests and the shared suites import. */
import { Fragment, NeutralElement, cloneElement, createElement, isElement } from './element'
import {
  useCallback,
  useDeferredValue,
  useEffect,
  useId,
  useImperativeHandle,
  useLayoutEffect,
  useMemo,
  useReducer,
  useRef,
  useState,
  useSyncExternalStore,
  useTransition,
} from './hooks'

export { act } from './mui-test-utils'
export {
  Fragment,
  cloneElement,
  createElement,
  useCallback,
  useDeferredValue,
  useEffect,
  useId,
  useImperativeHandle,
  useLayoutEffect,
  useMemo,
  useReducer,
  useRef,
  useState,
  useSyncExternalStore,
  useTransition,
}
export const isValidElement = isElement
export type { NeutralElement as ReactElement }

export function createRef<T>() {
  return { current: null as T | null }
}

/** A function component receiving `(props, ref)`; `ref` is an ordinary prop for a function host. */
export function forwardRef<P>(render: (props: P, ref: any) => any) {
  const component = (props: P & { ref?: any }) => {
    const { ref, ...rest } = props
    return render(rest as P, ref ?? null)
  }
  component.displayName = render.name
  return component
}

export function memo<T>(component: T) {
  return component
}

/**
 * A context cannot pass values down a tree the framework renders, so a provider has no neutral
 * equivalent: `useContext` returns the default and rendering a `Provider` fails that test only
 * (tests that need one are translated by hand).
 */
export function createContext<T>(defaultValue: T) {
  const Provider = () => {
    throw new Error('A React context Provider has no neutral equivalent in this layer.')
  }
  return { Provider, Consumer: Provider, _defaultValue: defaultValue }
}

export function useContext<T>(context: { _defaultValue: T }) {
  return context._defaultValue
}

/** Renders its children (there is no strict-mode double render here). */
export function StrictMode(props: { children?: unknown }) {
  return props.children
}

/** Renders its children; nothing suspends in this layer. */
export function Suspense(props: { children?: unknown }) {
  return props.children
}

/** Runs the update now: nothing renders concurrently in this layer. */
export function startTransition(callback: () => void) {
  callback()
}

export function lazy(): never {
  throw new Error('React.lazy has no neutral equivalent in this layer.')
}

export const Children = {
  toArray: (children: unknown) => (Array.isArray(children) ? children.flat(Infinity) : [children]),
  count: (children: unknown) => (Array.isArray(children) ? children.flat(Infinity).length : 1),
}

export default {
  Children,
  StrictMode,
  Suspense,
  createContext,
  lazy,
  startTransition,
  useContext,
  useDeferredValue,
  useEffect,
  useId,
  useImperativeHandle,
  useLayoutEffect,
  useReducer,
  useSyncExternalStore,
  useTransition,
  Fragment,
  cloneElement,
  createElement,
  createRef,
  forwardRef,
  isValidElement,
  memo,
  useCallback,
  useMemo,
  useRef,
  useState,
}
