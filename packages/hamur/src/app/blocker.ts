import type { ResolvedRoute } from "../adapter/types.ts"
import {
  blockedNavigation,
  navigationBlocker,
  navigationHook,
  navigationHookTarget,
  type BlockerArgs,
} from "./navigation.ts"

/** What `useBlocker` returns. */
export interface Blocker {
  state: "unblocked" | "blocked" | "proceeding"
  /** The target of the blocked navigation; `undefined` while unblocked and for a target that is not a page. */
  location?: ResolvedRoute
  /** Lets the blocked navigation go (state `proceeding`, then `unblocked` once it ends). */
  proceed(): void
  /** Keeps the page (state `unblocked`). */
  reset(): void
}

export type ShouldBlock = (args: BlockerArgs) => boolean

export interface UseBlockerOptions {
  shouldBlock: ShouldBlock
  /** A `beforeunload` listener asks the browser's own dialog while `shouldBlock({ from, to: null, type: "leave" })` is true. Default `true`. */
  beforeUnload?: boolean
}

/** The state of one `useBlocker`; the adapter keeps it while the component is mounted. */
export interface BlockerStore {
  get(): Blocker
  subscribe(listener: () => void): () => void
  /** The newest options of the component; read at each navigation. */
  setOptions(options: ShouldBlock | UseBlockerOptions): void
  /** Asks `shouldBlock` for `leave` again and adds or removes the `beforeunload` listener to match; the adapter calls it after each render. */
  sync(): void
  /** Registers the blocker on the page's navigator, and the `beforeunload` listener while `shouldBlock` holds for `leave`; returns the remover. */
  start(): () => void
}

const optionsOf = (options: ShouldBlock | UseBlockerOptions): UseBlockerOptions =>
  typeof options === "function" ? { shouldBlock: options } : options

/** The store behind every adapter's `useBlocker`. */
export function createBlocker(initial: ShouldBlock | UseBlockerOptions): BlockerStore {
  let options = optionsOf(initial)
  let answer: ((block: boolean) => void) | undefined
  let asked: BlockerArgs | undefined
  let turn = 0
  const listeners = new Set<() => void>()
  const set = (state: Blocker["state"], location?: ResolvedRoute) => {
    value = { state, ...(location ? { location } : {}), proceed, reset }
    for (const listener of [...listeners]) listener()
  }
  const take = () => {
    const pending = answer
    answer = undefined
    turn++
    return pending
  }
  function proceed(): void {
    if (!answer) return
    const pending = take()!
    const mine = turn
    set("proceeding", value.location)
    pending(false)
    const done = () => {
      if (turn === mine && value.state === "proceeding") set("unblocked")
    }
    const complete = asked && blockedNavigation(asked)
    if (complete) complete.then(done, done)
    else done()
  }
  function reset(): void {
    if (!answer) return
    take()!(true)
    set("unblocked")
  }
  let value: Blocker = { state: "unblocked", proceed, reset }

  const blocker = (args: BlockerArgs): boolean | Promise<boolean> => {
    if (value.state === "proceeding" || !options.shouldBlock(args)) return false
    take()?.(true)
    asked = args
    const mine = turn
    const ended = () => {
      if (turn === mine && answer) reset()
    }
    blockedNavigation(args)?.then(ended, ended)
    return new Promise<boolean>((resolve) => {
      answer = resolve
      set("blocked", args.to ?? undefined)
    })
  }

  let started = false
  let listening = false
  const leaving = (): boolean => {
    const from = navigationHookTarget()?.currentRoute
    return (
      options.beforeUnload !== false && from !== undefined && options.shouldBlock({ from, to: null, type: "leave" })
    )
  }
  const onBeforeUnload = (event: Event) => {
    if (value.state === "proceeding" || navigationHookTarget()?.unloadLetGo?.()) return
    if (leaving()) event.preventDefault()
  }
  function sync(): void {
    const wanted = leaving() && started
    if (wanted === listening || typeof addEventListener !== "function") return
    listening = wanted
    if (wanted) addEventListener("beforeunload", onBeforeUnload)
    else removeEventListener("beforeunload", onBeforeUnload)
  }

  return {
    get: () => value,
    subscribe(listener) {
      listeners.add(listener)
      return () => void listeners.delete(listener)
    },
    setOptions(next) {
      options = optionsOf(next)
    },
    sync,
    start() {
      started = true
      const removers = [navigationBlocker(blocker), navigationHook("after", sync)]
      const doc = (globalThis as { document?: Partial<Document> }).document
      for (const type of ["input", "change"]) {
        doc?.addEventListener?.(type, sync, true)
        removers.push(() => doc?.removeEventListener?.(type, sync, true))
      }
      sync()
      return () => {
        started = false
        for (const remove of removers) remove()
        sync()
        if (answer) take()!(true)
        if (value.state !== "unblocked") set("unblocked")
      }
    },
  }
}
