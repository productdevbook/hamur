import {
  compareItemEquality,
  getTreeUnloadedChecked,
  toggleTreeChecked,
  toggleTreeCheckedAll,
  type TreeCascadeValue,
  type TreeModel,
} from '@hamur/ui-core'
import type { ItemEqualityComparer, TreeAnnouncement, TreeNode } from '@hamur/ui-core'

/**
 * `loadChildren` with an AbortSignal, shared by Tree and Treegrid: one load per parent, aborted
 * when a newer one starts or the widget asks, the parents that loaded, loaded empty or failed, and
 * the status announcements of each step. The widget turns `onChange` and `onEmptied` into renders.
 */

/** A list of values compared with the widget's comparer. */
export class ValueList {
  values: unknown[] = []

  constructor(private readonly getComparer: () => ItemEqualityComparer) {}

  has(value: unknown) {
    const comparer = this.getComparer()
    return this.values.some((entry) => compareItemEquality(entry, value, comparer))
  }

  add(value: unknown) {
    if (!this.has(value)) {
      this.values = [...this.values, value]
    }
  }

  delete(value: unknown) {
    const comparer = this.getComparer()
    const next = this.values.filter((entry) => !compareItemEquality(entry, value, comparer))
    const changed = next.length !== this.values.length
    this.values = next
    return changed
  }
}

interface Selection {
  model: TreeModel
  value: unknown[]
  cascadeValue: TreeCascadeValue
}

type SelectionAction = (current: Selection, loaded: boolean) => unknown[] | undefined

export function toggleBranch(itemValue: unknown, force?: boolean): SelectionAction {
  return (current, loaded) => toggleTreeChecked({ ...current, itemValue, force: loaded || force })
}

export function checkRange(items: unknown[], base: unknown[]): SelectionAction {
  return (current, loaded) => {
    let value = loaded ? current.value : base
    for (const itemValue of items) {
      value = toggleTreeChecked({ ...current, value, itemValue, force: true }) ?? value
    }
    return value.slice()
  }
}

export function countChecked({ checked }: { checked: ReadonlyMap<TreeNode, string> | null }) {
  let count = 0
  checked?.forEach((state) => {
    if (state === 'checked') count++
  })
  return count
}

export const selectAllBranches: SelectionAction = (current, loaded) => {
  if (!loaded) return toggleTreeCheckedAll(current)
  const roots = current.model.roots.map((root) => root.value)
  return checkRange(roots, current.value)(current, true)
}

export interface ChildLoaderParams {
  getSelection(): Selection
  isItemEqualToValue: ItemEqualityComparer
  loadChildren?:
    | ((
        item: any,
        options: { signal: AbortSignal },
      ) => Promise<readonly unknown[] | void> | unknown)
    | undefined
  onLoadChildrenError?: ((item: any, error: unknown) => void) | undefined
  /** The name the announcements read for a parent. */
  getName(node: TreeNode): string
  announce(announcement: TreeAnnouncement): void
  /** A load started, ended or failed: what the parents render changed. */
  onChange(): void
  /** A parent loaded no children: it is a leaf now, so the model changed. */
  onEmptied(): void
  /** The children of `value` the app renders, once the expansion committed. */
  getRenderedCount(value: unknown): number
}

export class ChildLoader {
  private loads: Array<{
    value: unknown
    controller: AbortController
    result?: Promise<number | null>
  }> = []
  readonly errors: ValueList
  readonly emptied: ValueList
  readonly loaded: ValueList

  constructor(private readonly getParams: () => ChildLoaderParams) {
    const comparer = () => this.getParams().isItemEqualToValue
    this.errors = new ValueList(comparer)
    this.emptied = new ValueList(comparer)
    this.loaded = new ValueList(comparer)
  }

  private matches(a: unknown, b: unknown) {
    return (
      a !== undefined &&
      b !== undefined &&
      compareItemEquality(a, b, this.getParams().isItemEqualToValue)
    )
  }

  /** Whether opening the parent loads its children first: they are not known and never loaded. */
  canLoad(node: TreeNode) {
    return (
      Boolean(this.getParams().loadChildren) &&
      node.children === null &&
      !this.loaded.has(node.value)
    )
  }

  private lifetime = 0

  select(
    compute: SelectionAction,
    commit: (next: unknown[]) => void,
    needsLoad = (node: TreeNode) => this.canLoad(node),
  ) {
    const lifetime = this.lifetime
    const apply = (loaded: boolean): boolean => {
      const current = this.getParams().getSelection()
      if ('enabled' in current && current.enabled === false) return false
      const next = compute(current, loaded)
      if (!next) return false
      if (current.cascadeValue === 'leaves' && this.getParams().loadChildren) {
        const { model, value } = current
        const previous = new Set(getTreeUnloadedChecked(model, value))
        const pending = getTreeUnloadedChecked(model, next).filter(
          (node) => !previous.has(node) && needsLoad(node),
        )
        if (pending.length) {
          const loads = pending.map((node) => {
            const active = this.loads.find((load) => this.matches(load.value, node.value))
            return active?.result ?? this.load(node)
          })
          void Promise.all(loads).then((counts) => {
            if (counts.includes(null)) return
            // Wait for the application to render the loaded children.
            setTimeout(() => {
              if (lifetime !== this.lifetime) return
              const latest = this.getParams().getSelection().model
              if (
                pending.some((node) => {
                  const parent = latest.find(node.value)
                  return (
                    !parent || parent.disabled || !parent.selectable || parent.children === null
                  )
                })
              )
                return
              apply(true)
            }, 0)
          })
          return true
        }
      }
      commit(next)
      return true
    }
    return apply(false)
  }

  isLoading(value: unknown) {
    return this.loads.some((load) => this.matches(load.value, value))
  }

  hasError(value: unknown) {
    return this.errors.has(value)
  }

  abort(value: unknown) {
    const kept = []
    for (const load of this.loads) {
      if (this.matches(load.value, value)) {
        load.controller.abort()
      } else {
        kept.push(load)
      }
    }
    if (kept.length !== this.loads.length) {
      this.loads = kept
      this.getParams().onChange()
    }
  }

  /** Loads the children of a parent; resolves with their number, `-1` when unknown, or `null`. */
  load(node: TreeNode): Promise<number | null> {
    const params = this.getParams()
    const value = node.value
    this.abort(value)
    const controller = new AbortController()
    const load: (typeof this.loads)[number] = { value, controller }
    this.loads = [...this.loads, load]
    this.errors.delete(value)
    params.onChange()
    const name = params.getName(node)
    params.announce({ type: 'loading', name })
    let result: unknown
    try {
      result = params.loadChildren!(value, { signal: controller.signal })
    } catch (error) {
      result = Promise.reject(error)
    }
    load.result = Promise.resolve(result).then(
      (children) => {
        if (controller.signal.aborted) {
          return null
        }
        this.loads = this.loads.filter((load) => load.controller !== controller)
        const latest = this.getParams()
        if (!latest.getSelection().model.find(value)) {
          latest.onChange()
          return null
        }
        this.loaded.add(value)
        const count = Array.isArray(children) ? children.length : null
        if (count === 0) {
          this.emptied.add(value)
          latest.onEmptied()
          latest.announce({ type: 'empty', name })
          return 0
        }
        latest.onChange()
        return count ?? -1
      },
      (error) => {
        if (controller.signal.aborted) {
          return null
        }
        this.loads = this.loads.filter((load) => load.controller !== controller)
        this.errors.add(value)
        const latest = this.getParams()
        latest.onChange()
        latest.onLoadChildrenError?.(value, error)
        latest.announce({ type: 'loadError', name })
        return null
      },
    )
    return load.result
  }

  /** Announces a load that opened its parent; `-1` counts the children once they render. */
  announceLoaded(node: TreeNode, count: number) {
    const params = this.getParams()
    const name = params.getName(node)
    if (count >= 0) {
      params.announce({ type: 'loaded', name, count })
      return
    }
    setTimeout(() => {
      const latest = this.getParams()
      latest.announce({ type: 'loaded', name, count: latest.getRenderedCount(node.value) })
    }, 0)
  }

  /** Aborts every load. */
  dispose() {
    this.lifetime += 1
    for (const load of this.loads) {
      load.controller.abort()
    }
    this.loads = []
  }
}
