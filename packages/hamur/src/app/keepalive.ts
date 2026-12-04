import type { KeptUnit, Payload, RenderEntry, RenderTree, ResolvedRoute } from "../adapter/types.ts"
import type { Holder, KeepAliveBase, KeepAliveOption } from "./keepalive-key.ts"

export interface KeepAlive {
  /** Marks `tree` and puts the kept units in it against the tree painted before; returns `tree`. */
  paint(tree: RenderTree, route: ResolvedRoute, payload: Payload): RenderTree
  /** Called once the update of the last `paint` settled: the units it showed again stop holding their `useAsyncData` entries, which their components hold again by then. */
  settled(): void
}

interface Shown {
  components: RenderEntry[]
  route: ResolvedRoute
  payload: Payload
}

/** Every unit `holders` hold, nested units included. */
function unitsOf(holders: Holder[]): Array<{ unit: KeptUnit; owner: Holder }> {
  const all: Array<{ unit: KeptUnit; owner: Holder }> = []
  const visit = (owners: Holder[]) => {
    for (const owner of owners) {
      for (const unit of owner.kept ?? []) {
        all.push({ unit, owner })
        visit(unit.tree.components)
      }
    }
  }
  visit(holders)
  return all
}

/** The kept units of one app root, across the trees it paints, with what `base` holds; `retain` keeps the app's `useAsyncData` entries in use. */
export function createKeepAlive(
  { keepAliveKey, markKeepAlive, isFrame, keepsAlive, keepAliveMax }: KeepAliveBase,
  option: KeepAliveOption | undefined,
  retain?: () => () => void,
): KeepAlive {
  const max = keepAliveMax(option)
  const keys = new WeakMap<RenderEntry, string>()
  const stamps = new WeakMap<KeptUnit, number>()
  const holds = new WeakMap<KeptUnit, () => void>()
  let stamp = 0
  let active = keepsAlive({}, option)
  let last: (Shown & { tree: RenderTree }) | undefined
  let restoring: Array<() => void> = []

  const keyOf = (entry: RenderEntry) => keys.get(entry) ?? entry.id
  const release = (unit: KeptUnit) => {
    holds.get(unit)?.()
    holds.delete(unit)
  }

  function walk(before: Shown, at: number, tree: RenderTree, start: number, shown: Set<KeptUnit>): void {
    const list = tree.components
    let index = start
    for (; index < list.length && index - start + at < before.components.length; index++) {
      const previous = before.components[index - start + at]!
      const entry = list[index]!
      if (keyOf(previous) !== keyOf(entry)) break
      if (previous.kept?.length) entry.kept = previous.kept
    }
    const leaving = before.components[index - start + at]
    const entering = list[index]
    if (!leaving && !entering) return
    if ((leaving && isFrame(leaving)) || (entering && isFrame(entering))) return
    const parent: Holder = index > 0 ? list[index - 1]! : tree
    const kept = (parent.kept ?? []).slice()
    if (leaving?.keepalive !== undefined) {
      const unit: KeptUnit = {
        key: leaving.keepalive,
        tree: { components: before.components.slice(index - start + at) },
        payload: before.payload,
        route: before.route,
      }
      const same = kept.findIndex((item) => item.key === unit.key)
      if (same !== -1) kept.splice(same, 1)
      kept.push(unit)
      stamps.set(unit, ++stamp)
      if (retain) holds.set(unit, retain())
    }
    const found = entering ? kept.findIndex((item) => item.key === keyOf(entering)) : -1
    const restored = found === -1 ? undefined : kept.splice(found, 1)[0]!
    if (kept.length) parent.kept = kept
    else if (parent.kept) parent.kept = []
    if (!restored) return
    shown.add(restored)
    walk(
      { components: restored.tree.components, route: restored.route, payload: restored.payload },
      0,
      tree,
      index,
      shown,
    )
  }

  function trim(tree: RenderTree): void {
    for (;;) {
      const all = unitsOf([tree, ...tree.components])
      if (all.length <= max) return
      const oldest = all.reduce((first, item) => (stamps.get(item.unit)! < stamps.get(first.unit)! ? item : first))
      oldest.owner.kept = oldest.owner.kept!.filter((unit) => unit !== oldest.unit)
    }
  }

  return {
    paint(tree, route, payload) {
      for (const entry of tree.components) keys.set(entry, keepAliveKey(entry, route))
      const before = last
      const held = before ? unitsOf([before.tree, ...before.components]).map((item) => item.unit) : []
      last = { tree, components: tree.components, route, payload }
      if (!tree.error && keepsAlive(route.meta, option)) active = true
      markKeepAlive(tree, route, option, active)
      const shown = new Set<KeptUnit>()
      if (!tree.error && before && !before.tree.error) {
        if (before.tree.kept?.length && tree.kept) tree.kept = before.tree.kept
        walk(before, 0, tree, 0, shown)
        trim(tree)
      }
      const now = new Set(unitsOf([tree, ...tree.components]).map((item) => item.unit))
      for (const unit of held) {
        if (now.has(unit)) continue
        if (shown.has(unit)) restoring.push(() => release(unit))
        else release(unit)
      }
      return tree
    },
    settled() {
      const done = restoring
      restoring = []
      for (const run of done) run()
    },
  }
}
