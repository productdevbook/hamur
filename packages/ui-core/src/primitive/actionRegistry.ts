import type { ControlledInit, ControlledKey } from './controlled'

/** The action runners a primitive's `opt.lazyAction` and `api` look up once an adapter enabled them. */
export interface ActionRunners {
  readonly change: (init: ControlledInit) => ControlledKey
  readonly committed: (init: ControlledInit) => ControlledKey
  readonly state: (...args: any[]) => any
}

let runners: ActionRunners | undefined

export const registerActions = (next: ActionRunners) => {
  runners = next
}

export const registeredActions = () => runners
