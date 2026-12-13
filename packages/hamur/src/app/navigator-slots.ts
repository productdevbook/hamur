import type { RenderTree, ResolvedRoute } from "../adapter/types.ts"
import { slotEntryNames, withOutlets, type LoadedSlot, type TableMatch } from "./routes.ts"
import type { NavigatorState } from "./navigator-state.ts"

/** What the slots read of `createNavigator`'s closure: `interception` on the navigator state. */
export interface SlotsContext {
  readonly state: NavigatorState
}

export function createSlots(parent: SlotsContext) {
  const { state } = parent
  /** The tree each slot on screen shows, by `<owner>@<slot>`, with its routes' data; a slot with no page for the next URL keeps it. */
  let shownSlots = new Map<string, { tree: RenderTree; data: Record<string, unknown> }>()
  const slotKey = (match: TableMatch, owner: number, name: string) => `${match.chain[owner]!.name}@${name}`
  /** What the slots of `match` render, for their CSS, a slot without a page keeping the one on screen. */
  function slotNames(match: TableMatch): string[] {
    return [
      ...slotEntryNames(match),
      ...(match.slots ?? []).flatMap((slot) =>
        slot.match
          ? []
          : (shownSlots.get(slotKey(match, slot.owner, slot.name))?.tree.components.map((entry) => entry.id) ?? []),
      ),
    ]
  }
  /** Puts the slots of `match` in `tree` and the data of a kept or repainted slot in `data`, then records them as on screen. */
  function outlets(
    tree: RenderTree,
    match: TableMatch,
    slots: LoadedSlot[],
    route: ResolvedRoute,
    data: Record<string, unknown>,
  ): RenderTree {
    if (!slots.length && !shownSlots.size) return tree
    withOutlets(tree, match, slots, route, (owner, name) => shownSlots.get(`${owner}@${name}`)?.tree)
    const next = new Map<string, { tree: RenderTree; data: Record<string, unknown> }>()
    for (const { slot } of slots) {
      const owner = match.chain[slot.owner]!.name
      const outlet = tree.components.find((entry) => entry.id === owner)?.outlets?.[slot.name]
      if (!outlet) continue
      const key = `${owner}@${slot.name}`
      const before = shownSlots.get(key)?.data ?? {}
      const own: Record<string, unknown> = {}
      for (const { id } of outlet.components) {
        if (!Object.hasOwn(data, id) && Object.hasOwn(before, id)) data[id] = before[id]
        if (Object.hasOwn(data, id)) own[id] = data[id]
      }
      next.set(key, { tree: outlet, data: own })
    }
    shownSlots = next
    const over = state.interception
    const owner = over && tree.components.find((entry) => entry.id === over.owner)
    if (owner) {
      owner.outlets = { ...owner.outlets, [over.slot]: over.tree }
      Object.assign(data, over.data)
    }
    return tree
  }

  return { slotNames, outlets }
}
