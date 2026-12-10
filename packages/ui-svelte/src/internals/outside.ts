import type { PartModel } from './primitive.svelte'

const outsiders = new Map<string, (slot: string) => void>()

/**
 * A primitive whose parts render nothing outside their Root, after `outside` tells which one it
 * was (a development warning), where the others throw.
 */
export const renderNothingOutside = (id: string, outside: (slot: string) => void) =>
  void outsiders.set(id, outside)

/** The part of a primitive that renders nothing outside its Root. */
export const NOTHING: PartModel = {
  present: false,
  gated: false,
  state: undefined,
  props: {},
  render: undefined,
}

/** Whether the parts of `id` render nothing outside their Root: `slot` has told so. */
export function isOutside(id: string, slot: string) {
  outsiders.get(id)?.(slot)
  return outsiders.has(id)
}
