import type { Payload, RenderTree, ResolvedRoute } from "../../adapter/types.ts"
import {
  slotEntryNames,
  slotKey,
  withOutlets,
  type LoadedSlot,
  type SlotErrors,
  type SlotStates,
  type TableMatch,
} from "../routes.ts"
import type { NavigatorState } from "./state.ts"

export { loadSlots, withOutlets } from "../routes.ts"

/** What the slots read of `createNavigator`'s closure: `interception`, `shownPayload.slotErrors` and `slotWaits` on the navigator state. */
export interface SlotsContext {
  readonly clearError: NonNullable<SlotStates["clearError"]>
  readonly state: NavigatorState
}

interface ShownSlot {
  tree: RenderTree
  data: Record<string, unknown>
  reads: Record<string, unknown>
}

export function createSlots(parent: SlotsContext) {
  const { clearError, state } = parent
  /** The tree each slot on screen shows, by `<owner>@<slot>`, with its routes' data and reads; a slot with no page for the next URL keeps it. */
  let shownSlots = new Map<string, ShownSlot>()
  /** What the slots of `match` render, for their CSS, a slot without a page keeping the one on screen. */
  function slotNames(match: TableMatch): string[] {
    return [
      ...slotEntryNames(match),
      ...(match.slots ?? []).flatMap((slot) =>
        slot.match ? [] : (shownSlots.get(slotKey(match, slot))?.tree.components.map((entry) => entry.id) ?? []),
      ),
    ]
  }
  /** Puts the slots of `match` in `tree`, the data of a kept or repainted slot and the reads of a kept one in `payload`, then records them as on screen. */
  function outlets(
    tree: RenderTree,
    match: TableMatch,
    slots: LoadedSlot[],
    route: ResolvedRoute,
    payload: Payload,
  ): RenderTree {
    if (!slots.length && !shownSlots.size) return tree
    const data = (payload.data ??= {}) as Record<string, unknown>
    const reads = { ...(payload.reads as Record<string, unknown> | undefined) }
    const kept = (owner: string, name: string) => {
      const shown = shownSlots.get(`${owner}@${name}`)?.tree
      // The data a pending slot waits for is dropped by the navigation that keeps its place.
      return shown?.components.at(-1)?.pending ? undefined : shown
    }
    withOutlets(tree, match, slots, route, kept, {
      errors: state.shownPayload.slotErrors as SlotErrors | undefined,
      clearError,
      waits: state.slotWaits,
    })
    const next = new Map<string, ShownSlot>()
    for (const { slot } of slots) {
      const owner = match.chain[slot.owner]!.name
      const outlet = tree.components.find((entry) => entry.id === owner)?.outlets?.[slot.name]
      if (!outlet) continue
      const key = slotKey(match, slot)
      const before = shownSlots.get(key)?.data ?? {}
      const own: Record<string, unknown> = {}
      const readBefore = slot.match ? {} : (shownSlots.get(key)?.reads ?? {})
      const ownReads: Record<string, unknown> = {}
      for (const { id } of outlet.components) {
        if (!Object.hasOwn(data, id) && Object.hasOwn(before, id)) data[id] = before[id]
        if (Object.hasOwn(data, id)) own[id] = data[id]
        if (!Object.hasOwn(reads, id) && Object.hasOwn(readBefore, id)) reads[id] = readBefore[id]
        if (Object.hasOwn(reads, id)) ownReads[id] = reads[id]
      }
      next.set(key, { tree: outlet, data: own, reads: ownReads })
    }
    shownSlots = next
    const over = state.interception
    const owner = over && tree.components.find((entry) => entry.id === over.owner)
    if (owner) {
      owner.outlets = { ...owner.outlets, [over.slot]: over.tree }
      Object.assign(data, over.data)
      Object.assign(reads, over.reads)
    }
    if (Object.keys(reads).length) payload.reads = reads
    return tree
  }

  return { slotNames, outlets }
}
