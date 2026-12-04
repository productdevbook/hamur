import { createRenderEffect } from "solid-js"

const read = (value: unknown): unknown =>
  typeof value === "function" ? read(value()) : Array.isArray(value) ? value.map(read) : value

/** Reads a tree as `render` inserts it, without a DOM: Solid 2 builds a component's children only when something reads them. */
export function mounted(view: unknown): void {
  createRenderEffect(
    () => read(view),
    () => {},
  )
}
