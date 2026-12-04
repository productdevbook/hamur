import { createSignal as solidCreateSignal, createStore as solidCreateStore, snapshot } from "solid-js"
import { restored, track } from "./hmr.ts"

export * from "solid-js"

/** Dev only: app modules import `solid-js` from here, so a hot update starts from the last value; a function form is derived and computed again, so nothing of it is kept. */
export const createSignal = ((value?: unknown, ...rest: unknown[]) => {
  if (typeof value === "function") return (solidCreateSignal as (...args: unknown[]) => unknown)(value, ...rest)
  const signal = (solidCreateSignal as (...args: unknown[]) => [() => unknown, unknown])(restored(value), ...rest)
  track(signal[0])
  return signal
}) as typeof solidCreateSignal

export const createStore = ((value?: unknown, ...rest: unknown[]) => {
  if (typeof value === "function") return (solidCreateStore as (...args: unknown[]) => unknown)(value, ...rest)
  const store = (solidCreateStore as (...args: unknown[]) => [object, unknown])(restored(value), ...rest)
  track(() => snapshot(store[0]))
  return store
}) as typeof solidCreateStore
