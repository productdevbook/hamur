import { getContext } from "svelte"
import type { RouteValue, RouteFor, RouteName } from "hamur/adapter"
import { resolveRelative } from "hamur/adapter"
import type { Level } from "../contexts.ts"
import { LEVEL_KEY, useAppState } from "../contexts.ts"

export function useRoute<N extends RouteName>(name: N): RouteFor<N>
export function useRoute<N extends RouteName = never>(): RouteFor<N>
export function useRoute(): RouteValue
export function useRoute(name?: string): RouteValue {
  const read = useAppState("useRoute")
  const level = getContext<Level | undefined>(LEVEL_KEY)
  const route = () => level?.route ?? read().route
  return {
    get path() {
      return route().path
    },
    get fullPath() {
      return route().fullPath
    },
    get params() {
      return route().params
    },
    get query() {
      return route().query
    },
    get search() {
      return route().search
    },
    get hash() {
      return route().hash
    },
    get name() {
      return route().name
    },
    get meta() {
      return route().meta
    },
    get matched() {
      return route().matched
    },
    get groups() {
      return route().groups ?? []
    },
    get status() {
      return route().status
    },
    get error() {
      return route().error
    },
    get renderMode() {
      return route().renderMode
    },
    get state() {
      return route().state
    },
    get key() {
      return route().key
    },
    get navigationType() {
      return route().navigationType
    },
    get mask() {
      return route().mask
    },
  } as RouteValue
}

export function useResolvedPath(
  to: string | (() => string),
  { relative }: { relative?: "route" } = {},
): { readonly value: string } {
  const route = useRoute()
  return {
    get value() {
      return resolveRelative(typeof to === "function" ? to() : to, route, relative)
    },
  }
}
