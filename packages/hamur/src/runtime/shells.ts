import { SERVER_ISLAND_HOLE } from "../app/server-island.ts"
import type { AsyncData } from "../app/async-data.ts"
import { createError } from "../app/error.ts"
import { deferredEntries, heldPromise } from "../shared/deferred.ts"
import type { ShellBuild } from "../shared/prerender.ts"

/**
 * Every top-level promise of a route's data in `data` (and a route's data that is a promise) replaced by one that never
 * settles, so the shell renders each deferred value as its fallback and writes it pending; the route's object is copied.
 */
export function holdDeferred(data: Record<string, unknown>): void {
  const copies = new Map<string, Record<string, unknown>>()
  for (const { route, key, promise } of deferredEntries(data)) {
    promise.catch(() => {})
    const held = heldPromise()
    if (key === undefined) {
      data[route] = held
      continue
    }
    let copy = copies.get(route)
    if (!copy) copies.set(route, (copy = { ...(data[route] as Record<string, unknown>) }))
    copy[key] = held
  }
  for (const [route, copy] of copies) data[route] = copy
}

/**
 * `store.settled()` limited to `timeout` ms while a shell renders: a handler that awaits a held value never settles, so
 * past the limit the build fails, naming the keys still pending.
 */
export function limitSettled(store: AsyncData, building: ShellBuild, timeout: number): void {
  const settled = store.settled.bind(store)
  store.settled = () =>
    new Promise<void>((resolve, reject) => {
      const timer = setTimeout(() => {
        const keys = store.keys().filter((key) => store.get(key)?.status === "pending")
        const message = `useAsyncData ${keys.map((key) => JSON.stringify(key)).join(", ")} did not settle within app.streamTimeout (${timeout} ms) while the shell rendered; the shell holds the deferred values of the loads and the lazy reads, and a handler that awaits one never settles`
        building.refused ??= message
        reject(createError({ status: 500, message }))
      }, timeout)
      settled().then(
        () => (clearTimeout(timer), resolve()),
        (error: unknown) => (clearTimeout(timer), reject(error)),
      )
    })
}

const escapeAttribute = (text: string) =>
  text.replace(/[&"<>]/g, (char) => ({ "&": "&amp;", '"': "&quot;", "<": "&lt;", ">": "&gt;" })[char]!)

/** The HTML of a shell's server island hole, as the shell answer streams it after the document; the element of `name` and `uid` takes it in place of its fallback. */
export function serverIslandHole(name: string, uid: string, html: string): string {
  return `<template ${SERVER_ISLAND_HOLE}="${escapeAttribute(uid)}" name="${escapeAttribute(name)}">${html}</template>`
}
