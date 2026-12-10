import type { ReactiveCell } from '../controllable-state'
import type { Reactivity, Tracker } from './reactive'

interface Observer {
  readonly deps: Set<Set<Observer>>
  stopped?: boolean
  run(): void
}

const unsubscribe = (observer: Observer) => {
  for (const dep of observer.deps) dep.delete(observer)
  observer.deps.clear()
}

// Classes, so a cell's and a watch's methods are made once, not once per cell or watch (BN-581).
// The set of a cell's observers is made by its first tracked read.
class Cell<T> implements ReactiveCell<T> {
  /** A watch of any graph may read it. */
  observers: Set<Observer> | undefined = undefined
  #value: T
  #notify: (observers: Set<Observer> | undefined) => void
  constructor(value: T, notify: (observers: Set<Observer> | undefined) => void) {
    this.#value = value
    this.#notify = notify
  }
  get() {
    return this.#value
  }
  set(next: T) {
    if (!Object.is(next, this.#value)) {
      this.#value = next
      this.#notify(this.observers)
    }
  }
}

/** A watched function: its own tracker, so what it reads is passed in, never looked up. */
class Watch implements Observer, Tracker {
  readonly deps = new Set<Set<Observer>>()
  stopped?: boolean
  #fn: (tracker: Tracker | undefined) => void
  constructor(fn: (tracker: Tracker | undefined) => void) {
    this.#fn = fn
  }
  run() {
    unsubscribe(this)
    this.#fn(this)
  }
  read<T>(cell: ReactiveCell<T>) {
    // A cell of another graph, or of another copy of this module, is one too.
    if (!this.stopped && 'observers' in cell) {
      const observers = ((cell as Cell<T>).observers ??= new Set())
      this.deps.add(observers)
      observers.add(this)
    }
    return cell.get()
  }
}

/** Whether a watch reads the cell now. */
export const observed = (cell: ReactiveCell<unknown>) => !!(cell as Cell<unknown>).observers?.size

/**
 * The kernel's reactivity: a push-pull graph with no ambient observer. A watched function gets
 * its own tracker, so what it reads is passed in, never looked up; writes inside `batch` notify
 * each observer once when the outermost batch ends.
 */
export function createGraph(): Reactivity {
  const pending = new Set<Observer>()
  const after: (() => void)[] = []
  let depth = 0
  let flushing = false

  const flush = () => {
    if (!flushing) {
      flushing = true
      try {
        while (pending.size) {
          const observers = [...pending]
          pending.clear()
          for (const observer of observers) if (!observer.stopped) observer.run()
        }
      } finally {
        flushing = false
      }
      for (const fn of after.splice(0)) fn()
    }
  }
  const notify = (observers: Set<Observer> | undefined) => {
    if (observers) for (const observer of observers) pending.add(observer)
    if (!depth) flush()
  }

  return {
    untrack: (fn) => fn(),
    onCleanup() {},
    schedule(fn) {
      if (depth || flushing) after.push(fn)
      else queueMicrotask(fn)
    },
    cell: (value) => new Cell(value, notify),
    watch(fn) {
      const observer = new Watch(fn)
      observer.run()
      return () => {
        observer.stopped = true
        pending.delete(observer)
        unsubscribe(observer)
      }
    },
    settle: () => flush(),
    batch(fn) {
      depth += 1
      try {
        return fn()
      } finally {
        depth -= 1
        if (!depth) flush()
      }
    },
  }
}
