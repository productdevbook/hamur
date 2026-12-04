/** The shown state of one keep-alive wrapper and the `onPageActivated`/`onPageDeactivated` functions under it. */
export interface Activation {
  hidden: boolean
  readonly parent: Activation | undefined
  readonly children: Set<Activation>
  readonly on: Set<() => void>
  readonly off: Set<() => void>
}

export function activation(parent: Activation | undefined, hidden: boolean): Activation {
  const own: Activation = { hidden, parent, children: new Set(), on: new Set(), off: new Set() }
  parent?.children.add(own)
  return own
}

export function detach(own: Activation): void {
  own.parent?.children.delete(own)
}

/** Whether a page under `own` is on screen: no wrapper above it is hidden. */
export function shown(own: Activation | undefined): boolean {
  return !own || (!own.hidden && shown(own.parent))
}

let queue: Array<{ shown: boolean; fn: () => void }> | undefined

/** Runs `fn` once the commit is done; within one commit every deactivation runs before any activation, so a hide comes before the show it makes room for. */
export function later(isShown: boolean, fn: () => void): void {
  if (!queue) {
    queue = []
    queueMicrotask(() => {
      const run = queue!
      queue = undefined
      for (const item of run) if (!item.shown) item.fn()
      for (const item of run) if (item.shown) item.fn()
    })
  }
  queue.push({ shown: isShown, fn })
}

function fire(own: Activation, isShown: boolean): void {
  for (const fn of isShown ? own.on : own.off) later(isShown, fn)
  for (const child of own.children) if (!child.hidden) fire(child, isShown)
}

export function setHidden(own: Activation, hidden: boolean): void {
  if (own.hidden === hidden) return
  const before = shown(own)
  own.hidden = hidden
  if (shown(own) !== before) fire(own, !before)
}
